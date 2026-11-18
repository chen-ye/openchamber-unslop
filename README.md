# Unslop

Headless background extension for OpenChamber powered by `@openchamber/sdk` (`2.7.0`). Provides one-click background actions to rewrite chat messages, chat selections, and prose files according to the `cye-unslop` style guidelines.

## Features

- **Message Action (`unslop-message`)**: Available on assistant and user messages (`where: "message"`). Strips AI fluff and copies cleaned text to clipboard with word delta notification.
- **Selection Action (`unslop-selection`)**: Available on highlighted text selections (`where: "selection"`). Rewrites selected excerpts in the background and copies to clipboard.
- **File Action (`unslop-file`)**: Available on files in the project tree (`where: "file"`). Rewrites supported prose files (`.md`, `.mdx`, `.markdown`, `.txt`, `.rst`, `.adoc`) in place atomically with frontmatter protection.

## Core Rules (`cye-unslop`)

Implements Rules 3–36 from `cye-unslop`:

- **Content**: Cut superficial `-ing` phrases (Rule 3) and vague attributions (Rule 5).
- **Language**: Remove AI vocabulary (Rule 7), fancy ways to say "is" (Rule 8), "not just X, but Y" (Rule 9), forced rule of three (Rule 10), synonym cycling (Rule 11), and false ranges (Rule 12).
- **Style**: Eliminate em dashes (Rule 13), avoid colon overuse (Rule 14), boldface overuse (Rule 15), inline-header lists (Rule 16), title case headings (Rule 17), decorative emojis (Rule 18), and curly quotes (Rule 19).
- **Communication Artifacts**: Remove chatbot greetings/closings (Rule 20) and sycophantic framing (Rule 22).
- **Filler & Jargon**: Cut filler phrases (Rule 23), excessive hedging (Rule 24), generic conclusions (Rule 25), and abstract metaphor nouns (Rule 26).
- **Plain Speech**: Say what it does instead of how it feels (Rule 27), shorten or split dense sentences (Rule 28), prefer active voice (Rule 29), cut adverbs (Rule 30), prefer plain words (Rule 31), eliminate mannered prose (Rule 32), and avoid over-compression (Rule 33).
- **Fidelity & Procedures**: Keep facts, exact numbers, code blocks, URLs, and modal uncertainty intact (Rule 34). Order procedures safely (Rule 35). Keep fresh explanations concise (Rule 36).

## Safety & Invariants

- **Frontmatter Preservation**: Leading YAML frontmatter (`---\n...\n---\n`) is split before generation and reattached untouched.
- **Strict Tag Contract**: Requires `<unslop_output>...</unslop_output>` wrapping. Throws if missing or empty rather than risking data corruption.
- **Size Guardrails**: Proactively rejects inputs larger than 48,000 characters before calling `host.generate` to prevent timeouts or silent truncation.
- **Atomic Operations**: Verifies file paths stay inside the project directory, ignores directories and non-prose files gracefully, and skips unnecessary writes when content is already clean.

## Development

```bash
bun install
bun run build    # Bundles background/main.ts -> background/main.js
bun run check    # Validates extension manifest and HTML references
bun check --no-script
bun fmt --no-script
bun test
```
