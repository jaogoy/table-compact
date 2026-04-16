# Design Document: table-compact

## Problem

Obsidian's Live Preview editor automatically pads Markdown table cells with spaces
to visually align columns in plain text. For example, after editing a cell Obsidian
rewrites the entire table:

```
| Name | Value | Note |
| --- | --- | --- |
| foo | 1 | test |
```

becomes:

```
| Name  | Value | Note |
| ----- | ----- | ---- |
| foo   | 1     | test |
```

This is noisy in `git diff`, and undesirable when compact formatting is preferred.

## Goal

After the user stops editing a file, normalize every Markdown table back to
single-space padding:

```
| Name | Value | Note |
| --- | --- | --- |
| foo | 1 | test |
```

## Design

### Event flow

```
User edits file
      │
      ▼
vault 'modify' event fires
      │
      ├─ skip if not .md
      ├─ skip if triggered by this plugin (processing set)
      │
      ▼
Cancel any existing debounce timer for this file
Set a new timer (DEBOUNCE_MS = 5000 ms)
      │
      │   (user keeps typing → timer resets each time)
      │
      ▼  (5 s of inactivity)
Read file content
Run compactTables()
      │
      ├─ no change → done
      │
      ▼
Add file to processing set        ← prevents re-entry
Write normalized content to vault
Remove file from processing set
```

### Debounce

Each file has its own independent timer stored in a `Map<filePath, timeoutId>`.
A new `modify` event cancels the previous timer and starts a fresh one.
This ensures only the final state after a burst of edits is processed.

### Re-entry guard

Writing the normalized content back triggers another `modify` event.
The `processing` Set records files currently being written by the plugin,
so those events are ignored immediately.

### Table normalization (`compactTables`)

The function processes lines that match `/^\|(.+)\|$/` (table rows).

Each line is split on `|`, and every cell is trimmed then re-padded:

| Cell type | Detection | Output |
| --- | --- | --- |
| Regular | anything else | `' ' + trimmed + ' '` |
| Separator | `/^:?-+:?$/` | `' ' + left + '---' + right + ' '` |

Alignment markers on separator cells are preserved:

| Raw | Normalized |
| --- | --- |
| `:--------` | `:---` |
| `--------:` | `---:` |
| `:--------:` | `:---:` |
| `----------` | `---` |

### What is intentionally out of scope

- Tables inside fenced code blocks — the regex only matches bare `|…|` lines;
  code blocks are not specially handled, but in practice table rows inside
  code blocks are also matched. This is a known limitation and acceptable for
  the current use case.
- Tables in HTML blocks.
- Configurable padding width (always one space per side).
