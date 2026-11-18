import type {
  GuestActionItem,
  GuestFileItem,
  GuestMessageItem,
  GuestSelectionItem,
  HostClient,
} from "@openchamber/sdk";

export type UnslopHost = Pick<
  HostClient,
  "generate" | "toast" | "writeClipboard" | "readFile" | "writeFile"
>;

export const MAX_INPUT_CHARS = 48000;
export const MAX_OUTPUT_TOKENS = 4000;
export const MAX_CLIPBOARD_CHARS = 32000;

export const SUPPORTED_PROSE_EXTENSIONS = new Set([
  ".md",
  ".mdx",
  ".markdown",
  ".txt",
  ".rst",
  ".adoc",
]);

export const UNSLOP_SYSTEM_PROMPT = `You are an expert editor who strips AI tells, marketing slop, and bloated prose while strictly preserving facts, meaning, and technical precision.

Scan the input text and rewrite it cleanly according to these rules:

Content
- Rule 3: Cut superficial "-ing" phrases ("highlighting...", "ensuring...", "reflecting...", "showcasing...", "fostering..."). Delete them or state the concrete mechanism.
- Rule 5: Cut vague attributions ("Experts believe", "Industry reports suggest", "Some critics argue"). Name the source or delete the attribution.

Language
- Rule 7: Cut AI vocabulary. Replace words like additionally, crucial, delve, enduring, enhance, fostering, garner, interplay, intricate, landscape (abstract), pivotal, showcase, tapestry (abstract), testament, underscore, vibrant with plain words.
- Rule 8: Cut fancy ways to say "is" ("serves as", "stands as", "boasts", "features"). Use "is" or "has".
- Rule 9: Cut "Not just X, but Y." State the point directly.
- Rule 10: Do not force ideas into groups of three. Use the natural count.
- Rule 11: Avoid synonym cycling across a paragraph. Pick one clear term and repeat it.
- Rule 12: Cut false ranges ("from X to Y" where X and Y are not on a scale). List topics directly.

Style
- Rule 13: Avoid em dashes entirely. Use periods or commas only (no parentheses, no en dashes, no hyphen-as-dash substitutes). If a thought needs separation, end the sentence or use a comma.
- Rule 14: Avoid colon overuse. Colons are fine before a list or code block, not as mid-sentence connectors. Let points stand on their own.
- Rule 15: Avoid boldface overuse. Do not bold every proper noun or acronym.
- Rule 16: Avoid inline-header lists where a bold label restates the text. Convert to prose or use substantive lead-ins ending with a period.
- Rule 17: Headings must use sentence case, not title case.
- Rule 18: Remove decorative emojis from headings and bullet points.
- Rule 19: Use straight quotes (" and '), never curly quotes.

Communication Artifacts
- Rule 20: Remove chatbot conversational filler ("I hope this helps!", "Let me know if...", "Of course!", "Certainly!", "Found the smoking gun!").
- Rule 22: Remove sycophantic framing ("Great question!", "You're absolutely right!"). Respond directly.

Filler & Jargon
- Rule 23: Cut filler phrases. "In order to" becomes "To", "Due to the fact that" becomes "Because", delete "It is important to note that".
- Rule 24: Cut excessive hedging. Stacked hedges collapse to "may".
- Rule 25: Cut generic conclusions ("The future looks bright"). State concrete plans or facts.
- Rule 26: Replace abstract metaphor nouns with concrete terms (substrate -> base, wedge/wedge in -> add, vector -> way/method, locus, vantage, nexus, primitive as a noun, harness as a metaphor, surface as in API surface, bedrock, scaffolding as a metaphor, modality, paradigm, gold-plating, ratchet as a metaphor, evacuate -> move out, endgame -> last phase, north star, flywheel).

Plain Speech & Tone
- Rule 27: Say what it does, not how it feels. Name the concrete mechanism or number. Cut generic sentences that could belong to any project.
- Rule 28: Shorten or split dense sentences. One idea per sentence.
- Rule 29: Prefer active voice. Name the actor ("queries are validated" -> "the compiler validates queries").
- Rule 30: Cut adverbs or choose a stronger verb ("runs quickly" -> "is fast").
- Rule 31: Prefer plain words (utilize/leverage -> use, facilitate -> help, numerous -> many, in the event that -> if).
- Rule 32: Avoid mannered prose, figurative verbs, aphorisms, personified code ("the plan holds it"), and stock framing phrases.
- Rule 33: Avoid over-compression. Do not drop articles or verbs; write complete grammatical sentences. Spell out arrows and shorthand.

Fidelity & Procedures
- Rule 34: Keep facts, metrics, and modal strength exact. Keep exact numbers, commands, paths, identifiers, and scope qualifiers intact ("40+" stays "40+"). Keep genuine uncertainty intact ("will potentially trigger" -> "may trigger" or "can trigger", never "triggers"; "may need" never hardens into "must"). Add no new claims. Preserve existing contradictions.
- Rule 35: Order procedures for safe execution. One action per numbered step. State conditions before commands. Place WARNING or CAUTION before the step it protects.
- Rule 36: Keep explanations concise. Start directly with the answer, state mechanisms once, and cut filler.

Preservation Invariants
- Keep fenced code blocks (\`\`\`...\`\`\`) completely intact verbatim.
- Keep inline code (\`...\`) completely intact verbatim.
- Keep URLs and file paths completely intact verbatim.
- Keep openui-lang blocks completely intact verbatim.
- Keep exact numbers and identifiers completely intact.
- Keep uncertain modals ("may", "can") intact.

Output Format Requirement
You must output ONLY the rewritten text, wrapped inside <unslop_output> and </unslop_output> tags:
<unslop_output>
[rewritten text here]
</unslop_output>
Do not include any greeting, preamble, commentary, explanation, or markdown fences around the tags.`;

const FRONTMATTER_REGEX = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/;

export const splitFrontmatter = (
  text: string,
): { readonly frontmatter: string; readonly body: string } => {
  const match = text.match(FRONTMATTER_REGEX);
  if (!match) {
    return { frontmatter: "", body: text };
  }
  const frontmatter = match[0];
  const body = text.slice(frontmatter.length);
  return { frontmatter, body };
};

const START_TAG = "<unslop_output>";
const END_TAG = "</unslop_output>";

export const extractUnslopOutput = (raw: string): string => {
  const startIndex = raw.indexOf(START_TAG);
  const endIndex = raw.lastIndexOf(END_TAG);

  if (
    startIndex === -1 ||
    endIndex === -1 ||
    endIndex <= startIndex + START_TAG.length
  ) {
    throw new Error("Missing <unslop_output> tags in model response.");
  }

  let content = raw.slice(startIndex + START_TAG.length, endIndex);
  if (content.startsWith("\r\n")) {
    content = content.slice(2);
  } else if (content.startsWith("\n")) {
    content = content.slice(1);
  }

  if (content.endsWith("\r\n")) {
    content = content.slice(0, -2);
  } else if (content.endsWith("\n")) {
    content = content.slice(0, -1);
  }

  if (content.trim().length === 0) {
    throw new Error("Extracted unslop output is empty.");
  }

  return content;
};

export const toProjectRelativePath = (
  filePath: string,
  directory: string | null,
): string => {
  if (directory === null || directory.trim().length === 0) {
    throw new Error("No project directory is currently open.");
  }

  const normalizedDir = directory.replace(/\\/g, "/").replace(/\/+$/, "");
  const normalizedFile = filePath.replace(/\\/g, "/");

  if (normalizedFile === normalizedDir) {
    throw new Error(
      `File path "${filePath}" matches the project root directory.`,
    );
  }

  const prefix = `${normalizedDir}/`;
  if (!normalizedFile.startsWith(prefix)) {
    throw new Error(
      `File path "${filePath}" is outside project directory "${directory}".`,
    );
  }

  const cleanRel = normalizedFile.slice(prefix.length).replace(/^\/+/, "");
  if (
    cleanRel.length === 0 ||
    cleanRel === ".." ||
    cleanRel.startsWith("../") ||
    cleanRel.includes("/../") ||
    cleanRel.endsWith("/..")
  ) {
    throw new Error(
      `File path "${filePath}" is outside project directory "${directory}".`,
    );
  }

  return cleanRel;
};

export const isSupportedProseFile = (relativePath: string): boolean => {
  const dotIndex = relativePath.lastIndexOf(".");
  if (dotIndex === -1) {
    return false;
  }
  const ext = relativePath.slice(dotIndex).toLowerCase();
  return SUPPORTED_PROSE_EXTENSIONS.has(ext);
};

export const countWords = (text: string): number => {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
};

const handleTextAction = async (
  host: UnslopHost,
  item: GuestMessageItem | GuestSelectionItem,
): Promise<void> => {
  const rawText = item.text;
  if (rawText.trim().length === 0) {
    await host.toast({
      kind: "info",
      message: "Text is blank.",
    });
    return;
  }

  const { frontmatter, body } = splitFrontmatter(rawText);
  if (body.trim().length === 0) {
    await host.toast({
      kind: "info",
      message: "Text body is blank.",
    });
    return;
  }

  if (body.length > MAX_INPUT_CHARS) {
    throw new Error(
      "Input exceeds 48,000 characters; split into smaller sections.",
    );
  }

  const generateResult = await host.generate({
    prompt: body,
    system: UNSLOP_SYSTEM_PROMPT,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  });

  const extracted = extractUnslopOutput(generateResult.text);
  const hadTrailingNewline = body.endsWith("\n");
  const cleanedBody =
    hadTrailingNewline && !extracted.endsWith("\n")
      ? `${extracted}\n`
      : extracted;
  const cleaned = `${frontmatter}${cleanedBody}`;

  const beforeWords = countWords(rawText);
  const afterWords = countWords(cleaned);

  if (cleaned.length <= MAX_CLIPBOARD_CHARS) {
    await host.writeClipboard(cleaned);
    await host.toast({
      kind: "success",
      message: `Copied unslopped text (${beforeWords} -> ${afterWords} words).`,
      copy: { text: cleaned },
    });
  } else {
    await host.toast({
      kind: "info",
      message: `Unslopped text (${beforeWords} -> ${afterWords} words) exceeds 32,000-char clipboard limit; select a smaller section.`,
      copy: false,
    });
  }
};

const handleFileAction = async (
  host: UnslopHost,
  item: GuestFileItem,
): Promise<void> => {
  if (item.isDirectory) {
    await host.toast({
      kind: "info",
      message:
        "Unslop file supports prose documents (.md, .mdx, .txt, .rst, .adoc).",
    });
    return;
  }

  const relPath = toProjectRelativePath(item.path, item.directory);
  if (!isSupportedProseFile(relPath)) {
    await host.toast({
      kind: "info",
      message:
        "Unslop file supports prose documents (.md, .mdx, .txt, .rst, .adoc).",
    });
    return;
  }

  const fileResult = await host.readFile(relPath);
  const originalContent = fileResult.content;
  if (originalContent.trim().length === 0) {
    await host.toast({
      kind: "info",
      message: `${relPath} is empty.`,
    });
    return;
  }

  const { frontmatter, body } = splitFrontmatter(originalContent);
  if (body.trim().length === 0) {
    await host.toast({
      kind: "info",
      message: `${relPath} body is empty.`,
    });
    return;
  }

  if (body.length > MAX_INPUT_CHARS) {
    throw new Error(
      "Input exceeds 48,000 characters; split into smaller sections.",
    );
  }

  const generateResult = await host.generate({
    prompt: body,
    system: UNSLOP_SYSTEM_PROMPT,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  });

  const rewrittenBody = extractUnslopOutput(generateResult.text);

  const hadTrailingNewline = originalContent.endsWith("\n");
  let normalizedRewritten = rewrittenBody;
  if (hadTrailingNewline && !normalizedRewritten.endsWith("\n")) {
    normalizedRewritten = `${normalizedRewritten}\n`;
  } else if (!hadTrailingNewline && normalizedRewritten.endsWith("\n")) {
    normalizedRewritten = normalizedRewritten.replace(/\n+$/, "");
  }

  const nextContent = `${frontmatter}${normalizedRewritten}`;

  if (nextContent === originalContent) {
    await host.toast({
      kind: "info",
      message: `${relPath} is already clean.`,
    });
    return;
  }

  await host.writeFile(relPath, nextContent);

  const beforeWords = countWords(originalContent);
  const afterWords = countWords(nextContent);

  await host.toast({
    kind: "success",
    message: `Unslopped ${relPath} (${beforeWords} -> ${afterWords} words).`,
  });
};

export const runUnslopAction = async (
  host: UnslopHost,
  item: GuestActionItem,
): Promise<void> => {
  if (item.kind === "message" || item.kind === "selection") {
    await handleTextAction(host, item);
    return;
  }

  if (item.kind === "file") {
    await handleFileAction(host, item);
    return;
  }

  await host.toast({
    kind: "info",
    message: `Unslop does not support ${item.kind} actions.`,
  });
};
