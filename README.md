# Unslop extension for OpenChamber

Adds one-click background actions in OpenChamber to rewrite chat messages, text selections, and prose files into plain, direct writing while preserving facts, code, and formatting.

## Setup

1. Ensure you are running OpenChamber `>=2.7.0` with a model configured in OpenChamber (no external CLI is needed).
2. In OpenChamber **Settings → Extensions**, add or enable the `unslop` extension directory.

## Using Unslop in OpenChamber

### Message and selection actions

- **Unslop message**: Available on both assistant and user messages in chat. Rewrites the message in the background, copies the cleaned text to your clipboard, and shows a toast with the before and after word count.
- **Unslop** (selection): Available when you highlight text in chat. Rewrites the selected excerpt in the background and copies the result to your clipboard with a word-count toast.

Inputs larger than 48,000 characters are rejected so you can split them into smaller sections. Cleaned results longer than 32,000 characters exceed the clipboard limit and are reported in a toast without overwriting your clipboard.

### File action

- **Unslop file**: Right-click a supported prose document in the **Files** tree to rewrite it in place inside the open project directory.
- **Supported file types**: `.md`, `.mdx`, `.markdown`, `.txt`, `.rst`, and `.adoc`. Directories and other file types show an info toast without modifying anything.
- **Formatting and safety**: Leading YAML frontmatter (`--- ... ---`) and trailing newline style are preserved untouched. Files that are already clean are skipped (`<path> is already clean`), and file bodies over 48,000 characters are rejected.

### What Unslop cleans up

- Strips AI vocabulary, filler transitions, chatbot greetings and closings, sycophantic framing, vague attributions, forced groups of three, and stacked hedging.
- Rewrites passive voice, synonym cycling, inflated phrasing, unnecessary adverbs, and abstract jargon into active, plain, concise sentences.
- Removes style tells such as em dashes, excessive colons or boldface, inline-header lists, title-case headings, decorative emojis, and curly quotes.
- Keeps facts, exact numbers, genuine uncertainty (`may`, `can`), URLs, file paths, inline code, fenced code blocks, and `openui-lang` blocks intact.

## Development

```bash
bun run build
bun run check
bun test
```
