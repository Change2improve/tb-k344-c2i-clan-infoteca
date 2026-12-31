# Text Formatter

Pure TypeScript processing independent of Astro, Total Battle, the browser and the clipboard. The `formatter.ts` module accepts a string and options and returns the original and normalized counts, normalized text, substitutions, warnings and message parts with their exact lengths.

```ts
import { formatText } from './formatter.ts';
const result = formatText('Hello → world', {
  limit: 900,
  numberMessages: true,
  normalize: true
});
```

- Default character-count policy: UTF-16 code units (JavaScript string length). The caller can request Unicode code points instead. Neither is asserted to be Total Battle's actual counting method; confirm the destination's counter.
- Optional plain-chat normalization replaces selected typography, whitespace and formatting marks. CRLF and CR always become LF. Letters with accents and ordinary punctuation are preserved.
- Warnings are heuristic, not a verified list of disallowed characters. Unknown symbols, non-Latin characters and join controls are retained and flagged for review. The default profile can be replaced via `profile`.
- Message bodies preserve the normalized text exactly and in order (except whitespace-only input produces no messages). Prefer paragraph or line boundaries, then word boundaries. Long tokens may be split only at Unicode grapheme boundaries, with a warning. A grapheme that cannot fit raises an error rather than losing data.
- Optional numbering uses ASCII `[i/n]` followed by a line break and counts this header against the limit. Single messages are unnumbered. The engine reserves space using the final total's digit width; it may leave a few unused characters in earlier messages.
- The generic engine accepts 1–10,000 units; the interface allows 20–10,000 and defaults to 900. Too-small limits raise an error. No automatic sending, moderation bypass, network calls or persistent text storage.

## Interface

`app.ts` is the DOM/clipboard adapter. `i18n.ts` supplies English, Spanish, Brazilian Portuguese and French strings. `src/components/tools/ChatFormatter.astro` renders the localized interface, compatible with the light and dark Starlight themes. Copy operations are explicit; if clipboard access fails, the preview is selected for manual copying. The formatted-text copy is the normalized, unsplit text (not a single limit-constrained message); the individual copy buttons are the limit-constrained outputs.

## Verification

Run `npm.cmd test`, `npm.cmd run build` and `npm.cmd run dev` on Windows. The pure engine tests cover boundary counts, number prefixes, normalization, preservation, warnings, graphemes, configurable profiles and locales. Verify browser rendering, clipboard behavior, the theme switch and the destination's own character counter separately.
