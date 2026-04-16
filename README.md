# table-compact

An Obsidian plugin that removes extra padding spaces from Markdown tables every time a file is saved.

## Problem

When editing tables in Obsidian's Live Preview mode, the editor automatically pads cells with spaces to align columns:

```
| Name     | Value | Note   |
| -------- | ----- | ------ |
| foo      | 1     | test   |
```

## What this plugin does

After each save, cells are normalized to single-space padding:

```
| Name | Value | Note |
| --- | --- | --- |
| foo | 1 | test |
```

Alignment markers in separator rows are preserved:

| Input      | Output   |
| ---------- | -------- |
| `:-------` | `:---`   |
| `-------:` | `---:`   |
| `:-------:` | `:---:` |
| `---------` | `---`   |

## Installation

1. Copy (or symlink) this folder into your vault's `.obsidian/plugins/table-compact/`
2. Restart Obsidian
3. Go to **Settings → Community plugins**, disable Safe mode if needed, then enable **Table Compact**

## Development

No build step required. `main.js` uses the Obsidian API directly via `require('obsidian')`.

## Disclaimer

This plugin was generated with the assistance of AI. It has not been extensively tested.
Use at your own risk and always keep backups of your vault.
