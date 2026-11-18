import { describe, expect, it } from "bun:test";
import type {
  FileReadResult,
  FileWriteResult,
  GenerateRequest,
  GenerateResult,
  GuestActionItem,
  GuestFileItem,
  GuestMessageItem,
  GuestSelectionItem,
  ToastRequest,
} from "@openchamber/sdk";
import {
  MAX_INPUT_CHARS,
  MAX_OUTPUT_TOKENS,
  UNSLOP_SYSTEM_PROMPT,
  countWords,
  extractUnslopOutput,
  isSupportedProseFile,
  runUnslopAction,
  splitFrontmatter,
  toProjectRelativePath,
  type UnslopHost,
} from "../src/unslop-core.ts";

type MockHostCalls = {
  generate: GenerateRequest[];
  toast: ToastRequest[];
  writeClipboard: string[];
  readFile: string[];
  writeFile: Array<{ path: string; content: string }>;
};

const createMockHost = (overrides?: {
  generateResult?: string;
  fileContent?: string;
}): { host: UnslopHost; calls: MockHostCalls } => {
  const calls: MockHostCalls = {
    generate: [],
    toast: [],
    writeClipboard: [],
    readFile: [],
    writeFile: [],
  };

  const host: UnslopHost = {
    generate: async (request: GenerateRequest): Promise<GenerateResult> => {
      calls.generate.push(request);
      return {
        text:
          overrides?.generateResult ??
          `<unslop_output>\n${request.prompt}\n</unslop_output>`,
      };
    },
    toast: async (request: ToastRequest): Promise<void> => {
      calls.toast.push(request);
    },
    writeClipboard: async (text: string): Promise<void> => {
      calls.writeClipboard.push(text);
    },
    readFile: async (path: string): Promise<FileReadResult> => {
      calls.readFile.push(path);
      return {
        content: overrides?.fileContent ?? "# Hello world\n",
      };
    },
    writeFile: async (
      path: string,
      content: string,
    ): Promise<FileWriteResult> => {
      calls.writeFile.push({ path, content });
      return { written: true };
    },
  };

  return { host, calls };
};

describe("UNSLOP_SYSTEM_PROMPT", () => {
  it("is under 7800 characters strictly conforming to GUEST_GENERATE_SYSTEM_MAX", () => {
    expect(UNSLOP_SYSTEM_PROMPT.length).toBeGreaterThan(0);
    expect(UNSLOP_SYSTEM_PROMPT.length).toBeLessThanOrEqual(7800);
  });

  it("contains instructions for rules 3 to 36 and required output tags", () => {
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 3");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 5");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 7");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 8");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 9");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 10");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 11");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 12");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 13");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 14");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 15");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 16");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 17");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 18");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 19");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 20");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 22");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 23");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 24");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 25");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 26");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 27");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 28");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 29");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 30");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 31");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 32");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 33");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 34");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 35");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("Rule 36");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("<unslop_output>");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("</unslop_output>");
  });

  it("mandates preserving code blocks, URLs, openui-lang, and modals", () => {
    expect(UNSLOP_SYSTEM_PROMPT).toContain("fenced code blocks");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("inline code");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("URLs and file paths");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("openui-lang");
    expect(UNSLOP_SYSTEM_PROMPT).toContain("exact numbers");
  });
});

describe("splitFrontmatter", () => {
  it("splits standard YAML frontmatter cleanly", () => {
    const input =
      "---\ntitle: Test\ndate: 2026-11-10\n---\n# Headline\n\nBody prose.";
    const result = splitFrontmatter(input);
    expect(result.frontmatter).toBe(
      "---\ntitle: Test\ndate: 2026-11-10\n---\n",
    );
    expect(result.body).toBe("# Headline\n\nBody prose.");
    expect(result.frontmatter + result.body).toBe(input);
  });

  it("supports CRLF line endings in frontmatter", () => {
    const input = "---\r\ntitle: Windows\r\n---\r\nBody text.";
    const result = splitFrontmatter(input);
    expect(result.frontmatter).toBe("---\r\ntitle: Windows\r\n---\r\n");
    expect(result.body).toBe("Body text.");
  });

  it("handles frontmatter without trailing body", () => {
    const input = "---\ntitle: Solo\n---";
    const result = splitFrontmatter(input);
    expect(result.frontmatter).toBe("---\ntitle: Solo\n---");
    expect(result.body).toBe("");
  });

  it("returns empty frontmatter when no frontmatter exists", () => {
    const input = "# Just a markdown document\n\nWith some text.";
    const result = splitFrontmatter(input);
    expect(result.frontmatter).toBe("");
    expect(result.body).toBe(input);
  });

  it("does not treat mid-document horizontal rules as frontmatter", () => {
    const input = "First section\n\n---\n\nSecond section";
    const result = splitFrontmatter(input);
    expect(result.frontmatter).toBe("");
    expect(result.body).toBe(input);
  });

  it("returns empty frontmatter for unclosed frontmatter delimiters", () => {
    const input = "---\ntitle: Unclosed\nNo closing delimiter";
    const result = splitFrontmatter(input);
    expect(result.frontmatter).toBe("");
    expect(result.body).toBe(input);
  });
});

describe("extractUnslopOutput", () => {
  it("extracts output from well-formed tags and trims wrapping newlines", () => {
    const raw = "<unslop_output>\nClean text here.\n</unslop_output>";
    expect(extractUnslopOutput(raw)).toBe("Clean text here.");
  });

  it("handles CRLF tags properly", () => {
    const raw = "<unslop_output>\r\nClean CRLF text.\r\n</unslop_output>";
    expect(extractUnslopOutput(raw)).toBe("Clean CRLF text.");
  });

  it("extracts content when model includes commentary outside tags", () => {
    const raw =
      "Here is your rewritten text:\n<unslop_output>\nClean content.\n</unslop_output>\nI hope this was helpful.";
    expect(extractUnslopOutput(raw)).toBe("Clean content.");
  });

  it("throws an error if opening tag is missing", () => {
    const raw = "Clean text without start tag.</unslop_output>";
    expect(() => extractUnslopOutput(raw)).toThrow(
      "Missing <unslop_output> tags in model response.",
    );
  });

  it("throws an error if closing tag is missing", () => {
    const raw = "<unslop_output>\nClean text without end tag.";
    expect(() => extractUnslopOutput(raw)).toThrow(
      "Missing <unslop_output> tags in model response.",
    );
  });

  it("throws an error if tags are inverted or adjacent without content", () => {
    expect(() =>
      extractUnslopOutput("<unslop_output></unslop_output>"),
    ).toThrow("Missing <unslop_output> tags in model response.");
  });

  it("throws an error if content between tags is empty whitespace", () => {
    expect(() =>
      extractUnslopOutput("<unslop_output>\n   \n\t  \n</unslop_output>"),
    ).toThrow("Extracted unslop output is empty.");
  });
});

describe("toProjectRelativePath", () => {
  it("resolves project-relative path within directory", () => {
    expect(
      toProjectRelativePath(
        "/home/user/project/docs/guide.md",
        "/home/user/project",
      ),
    ).toBe("docs/guide.md");
  });

  it("resolves top-level project file", () => {
    expect(
      toProjectRelativePath(
        "/home/user/project/README.md",
        "/home/user/project",
      ),
    ).toBe("README.md");
  });

  it("handles directory with trailing slash", () => {
    expect(
      toProjectRelativePath(
        "/home/user/project/src/notes.txt",
        "/home/user/project/",
      ),
    ).toBe("src/notes.txt");
  });

  it("throws if directory is null or empty", () => {
    expect(() =>
      toProjectRelativePath("/home/user/project/README.md", null),
    ).toThrow("No project directory is currently open.");
    expect(() =>
      toProjectRelativePath("/home/user/project/README.md", "  "),
    ).toThrow("No project directory is currently open.");
  });

  it("throws if filePath matches the directory root", () => {
    expect(() =>
      toProjectRelativePath("/home/user/project", "/home/user/project"),
    ).toThrow("matches the project root directory.");
  });

  it("throws if filePath is outside the directory", () => {
    expect(() =>
      toProjectRelativePath("/etc/passwd", "/home/user/project"),
    ).toThrow("is outside project directory");
    expect(() =>
      toProjectRelativePath(
        "/home/user/other-project/file.md",
        "/home/user/project",
      ),
    ).toThrow("is outside project directory");
  });
});

describe("isSupportedProseFile", () => {
  it("returns true for supported prose extensions case-insensitively", () => {
    expect(isSupportedProseFile("README.md")).toBe(true);
    expect(isSupportedProseFile("docs/guide.MD")).toBe(true);
    expect(isSupportedProseFile("page.mdx")).toBe(true);
    expect(isSupportedProseFile("article.markdown")).toBe(true);
    expect(isSupportedProseFile("notes.txt")).toBe(true);
    expect(isSupportedProseFile("manual.rst")).toBe(true);
    expect(isSupportedProseFile("spec.adoc")).toBe(true);
    expect(isSupportedProseFile("spec.ADOC")).toBe(true);
  });

  it("returns false for unsupported files", () => {
    expect(isSupportedProseFile("main.ts")).toBe(false);
    expect(isSupportedProseFile("index.js")).toBe(false);
    expect(isSupportedProseFile("package.json")).toBe(false);
    expect(isSupportedProseFile("styles.css")).toBe(false);
    expect(isSupportedProseFile("image.png")).toBe(false);
    expect(isSupportedProseFile("Dockerfile")).toBe(false);
  });
});

describe("countWords", () => {
  it("counts words accurately across whitespace boundaries", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
    expect(countWords("word")).toBe(1);
    expect(countWords("two words")).toBe(2);
    expect(countWords("three \n separated \t words")).toBe(3);
  });
});

describe("runUnslopAction - Message & Selection", () => {
  it("shows an info toast if message text is empty", async () => {
    const { host, calls } = createMockHost();
    const item: GuestMessageItem = {
      kind: "message",
      action: "unslop-message",
      sessionId: "ses-1",
      sessionTitle: "Session 1",
      directory: "/home/user/project",
      messageId: "msg-1",
      role: "assistant",
      text: "   \n  ",
    };

    await runUnslopAction(host, item);
    expect(calls.toast).toHaveLength(1);
    expect(calls.toast[0]?.kind).toBe("info");
    expect(calls.generate).toHaveLength(0);
  });

  it("shows an info toast if message body after frontmatter is empty", async () => {
    const { host, calls } = createMockHost();
    const item: GuestMessageItem = {
      kind: "message",
      action: "unslop-message",
      sessionId: "ses-1",
      sessionTitle: "Session 1",
      directory: "/home/user/project",
      messageId: "msg-1",
      role: "assistant",
      text: "---\ntitle: Empty\n---\n   ",
    };

    await runUnslopAction(host, item);
    expect(calls.toast).toHaveLength(1);
    expect(calls.toast[0]?.kind).toBe("info");
    expect(calls.generate).toHaveLength(0);
  });

  it("throws an error if input exceeds 48000 characters before calling generate", async () => {
    const { host, calls } = createMockHost();
    const item: GuestMessageItem = {
      kind: "message",
      action: "unslop-message",
      sessionId: "ses-1",
      sessionTitle: "Session 1",
      directory: "/home/user/project",
      messageId: "msg-1",
      role: "assistant",
      text: "A".repeat(MAX_INPUT_CHARS + 1),
    };

    expect(runUnslopAction(host, item)).rejects.toThrow(
      "Input exceeds 48,000 characters; split into smaller sections.",
    );
    expect(calls.generate).toHaveLength(0);
  });

  it("rewrites message, copies to clipboard, and preserves trailing newline", async () => {
    const { host, calls } = createMockHost({
      generateResult: "<unslop_output>\nConcise clean text.\n</unslop_output>",
    });
    const item: GuestMessageItem = {
      kind: "message",
      action: "unslop-message",
      sessionId: "ses-1",
      sessionTitle: "Session 1",
      directory: "/home/user/project",
      messageId: "msg-1",
      role: "assistant",
      text: "Superficial -ing words showcasing extensive bloated prose.\n",
    };

    await runUnslopAction(host, item);
    expect(calls.generate).toHaveLength(1);
    expect(calls.generate[0]?.maxOutputTokens).toBe(MAX_OUTPUT_TOKENS);
    expect(calls.generate[0]?.system).toBe(UNSLOP_SYSTEM_PROMPT);

    expect(calls.writeClipboard).toHaveLength(1);
    expect(calls.writeClipboard[0]).toBe("Concise clean text.\n");

    expect(calls.toast).toHaveLength(1);
    expect(calls.toast[0]?.kind).toBe("success");
    expect(calls.toast[0]?.message).toContain("Copied unslopped text");
    expect(calls.toast[0]?.copy).toEqual({ text: "Concise clean text.\n" });
  });

  it("rewrites selection, preserving frontmatter if present", async () => {
    const { host, calls } = createMockHost({
      generateResult: "<unslop_output>\nBody text.\n</unslop_output>",
    });
    const item: GuestSelectionItem = {
      kind: "selection",
      action: "unslop-selection",
      sessionId: "ses-1",
      directory: "/home/user/project",
      messageId: "msg-1",
      text: "---\ntitle: Meta\n---\nOriginal text.",
    };

    await runUnslopAction(host, item);
    expect(calls.generate).toHaveLength(1);
    expect(calls.generate[0]?.prompt).toBe("Original text.");

    expect(calls.writeClipboard).toHaveLength(1);
    expect(calls.writeClipboard[0]).toBe("---\ntitle: Meta\n---\nBody text.");
  });

  it("skips clipboard write and sets copy: false when output exceeds 32000 chars", async () => {
    const hugeOutput = "W ".repeat(17000);
    const { host, calls } = createMockHost({
      generateResult: `<unslop_output>\n${hugeOutput}\n</unslop_output>`,
    });
    const item: GuestSelectionItem = {
      kind: "selection",
      action: "unslop-selection",
      sessionId: "ses-1",
      directory: "/home/user/project",
      messageId: "msg-1",
      text: "Short input prompt",
    };

    await runUnslopAction(host, item);
    expect(calls.writeClipboard).toHaveLength(0);
    expect(calls.toast).toHaveLength(1);
    expect(calls.toast[0]?.kind).toBe("info");
    expect(calls.toast[0]?.copy).toBe(false);
  });
});

describe("runUnslopAction - File", () => {
  it("shows an info toast without error when file item is a directory", async () => {
    const { host, calls } = createMockHost();
    const item: GuestFileItem = {
      kind: "file",
      action: "unslop-file",
      directory: "/home/user/project",
      path: "/home/user/project/docs",
      isDirectory: true,
    };

    await runUnslopAction(host, item);
    expect(calls.toast).toHaveLength(1);
    expect(calls.toast[0]?.kind).toBe("info");
    expect(calls.toast[0]?.message).toContain("supports prose documents");
    expect(calls.readFile).toHaveLength(0);
  });

  it("shows an info toast without error when file has unsupported extension", async () => {
    const { host, calls } = createMockHost();
    const item: GuestFileItem = {
      kind: "file",
      action: "unslop-file",
      directory: "/home/user/project",
      path: "/home/user/project/src/index.ts",
      isDirectory: false,
    };

    await runUnslopAction(host, item);
    expect(calls.toast).toHaveLength(1);
    expect(calls.toast[0]?.kind).toBe("info");
    expect(calls.toast[0]?.message).toContain("supports prose documents");
    expect(calls.readFile).toHaveLength(0);
  });

  it("throws an error if file path is outside project directory", async () => {
    const { host } = createMockHost();
    const item: GuestFileItem = {
      kind: "file",
      action: "unslop-file",
      directory: "/home/user/project",
      path: "/other/outside/readme.md",
      isDirectory: false,
    };

    expect(runUnslopAction(host, item)).rejects.toThrow(
      "is outside project directory",
    );
  });

  it("shows an info toast if file content is empty", async () => {
    const { host, calls } = createMockHost({
      fileContent: "   \n  ",
    });
    const item: GuestFileItem = {
      kind: "file",
      action: "unslop-file",
      directory: "/home/user/project",
      path: "/home/user/project/empty.md",
      isDirectory: false,
    };

    await runUnslopAction(host, item);
    expect(calls.readFile).toEqual(["empty.md"]);
    expect(calls.toast).toHaveLength(1);
    expect(calls.toast[0]?.kind).toBe("info");
    expect(calls.toast[0]?.message).toBe("empty.md is empty.");
    expect(calls.generate).toHaveLength(0);
  });

  it("shows an info toast if file body is empty after frontmatter", async () => {
    const { host, calls } = createMockHost({
      fileContent: "---\ntitle: Test\n---\n   ",
    });
    const item: GuestFileItem = {
      kind: "file",
      action: "unslop-file",
      directory: "/home/user/project",
      path: "/home/user/project/empty-body.md",
      isDirectory: false,
    };

    await runUnslopAction(host, item);
    expect(calls.toast).toHaveLength(1);
    expect(calls.toast[0]?.kind).toBe("info");
    expect(calls.toast[0]?.message).toBe("empty-body.md body is empty.");
    expect(calls.generate).toHaveLength(0);
  });

  it("shows info toast and skips writing if file is already clean", async () => {
    const content = "# Clean Document\n\nDirect facts.\n";
    const { host, calls } = createMockHost({
      fileContent: content,
      generateResult: `<unslop_output>\n# Clean Document\n\nDirect facts.\n</unslop_output>`,
    });
    const item: GuestFileItem = {
      kind: "file",
      action: "unslop-file",
      directory: "/home/user/project",
      path: "/home/user/project/clean.md",
      isDirectory: false,
    };

    await runUnslopAction(host, item);
    expect(calls.readFile).toEqual(["clean.md"]);
    expect(calls.generate).toHaveLength(1);
    expect(calls.writeFile).toHaveLength(0);
    expect(calls.toast).toHaveLength(1);
    expect(calls.toast[0]?.kind).toBe("info");
    expect(calls.toast[0]?.message).toBe("clean.md is already clean.");
  });

  it("rewrites file atomically, preserves frontmatter and trailing newline", async () => {
    const original =
      "---\ntitle: Guide\n---\n# Guide\n\nSuperficial fluff showcasing features.\n";
    const { host, calls } = createMockHost({
      fileContent: original,
      generateResult:
        "<unslop_output>\n# Guide\n\nDirect facts and features.\n</unslop_output>",
    });
    const item: GuestFileItem = {
      kind: "file",
      action: "unslop-file",
      directory: "/home/user/project",
      path: "/home/user/project/docs/guide.md",
      isDirectory: false,
    };

    await runUnslopAction(host, item);
    expect(calls.readFile).toEqual(["docs/guide.md"]);
    expect(calls.generate).toHaveLength(1);
    expect(calls.writeFile).toHaveLength(1);
    expect(calls.writeFile[0]?.path).toBe("docs/guide.md");
    expect(calls.writeFile[0]?.content).toBe(
      "---\ntitle: Guide\n---\n# Guide\n\nDirect facts and features.\n",
    );

    expect(calls.toast).toHaveLength(1);
    expect(calls.toast[0]?.kind).toBe("success");
    expect(calls.toast[0]?.message).toContain("Unslopped docs/guide.md");
  });

  it("preserves non-trailing-newline convention when original had none", async () => {
    const original = "# Title\n\nSome text";
    const { host, calls } = createMockHost({
      fileContent: original,
      generateResult:
        "<unslop_output>\n# Title\n\nRewritten text\n</unslop_output>",
    });
    const item: GuestFileItem = {
      kind: "file",
      action: "unslop-file",
      directory: "/home/user/project",
      path: "/home/user/project/file.md",
      isDirectory: false,
    };

    await runUnslopAction(host, item);
    expect(calls.writeFile).toHaveLength(1);
    expect(calls.writeFile[0]?.content).toBe("# Title\n\nRewritten text");
  });
});

describe("runUnslopAction - Unsupported items", () => {
  it("toasts info for unsupported action item kinds", async () => {
    const { host, calls } = createMockHost();
    const item: GuestActionItem = {
      kind: "diff",
      action: "unslop-diff",
      directory: "/home/user/project",
      path: "src/file.ts",
      startLine: 1,
      endLine: 5,
    };

    await runUnslopAction(host, item);
    expect(calls.toast).toHaveLength(1);
    expect(calls.toast[0]?.kind).toBe("info");
    expect(calls.toast[0]?.message).toBe(
      "Unslop does not support diff actions.",
    );
  });
});
