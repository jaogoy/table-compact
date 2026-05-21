const { Plugin, TFile } = require('obsidian');

const DEBOUNCE_MS = 5000;

module.exports = class TableCompactPlugin extends Plugin {
  async onload() {
    // Map<filePath, timeoutId>
    const timers = new Map();
    const processing = new Set();

    this.registerEvent(
      this.app.vault.on('modify', (file) => {
        if (!(file instanceof TFile)) return;
        if (file.extension !== 'md') return;
        if (processing.has(file.path)) return;

        // Cancel previous pending timer for this file
        if (timers.has(file.path)) {
          clearTimeout(timers.get(file.path));
        }

        const timer = setTimeout(async () => {
          timers.delete(file.path);

          const content = await this.app.vault.read(file);
          const newContent = compactTables(content);
          if (newContent === content) return;

          processing.add(file.path);
          try {
            await this.app.vault.modify(file, newContent);
          } finally {
            processing.delete(file.path);
          }
        }, DEBOUNCE_MS);

        timers.set(file.path, timer);
      })
    );

    console.log('Table Compact plugin loaded');
  }

  onunload() {
    // Nothing to clean up; timers are garbage-collected with the plugin
  }
};

/**
 * Normalize markdown table cell padding:
 *   - Regular cells:  |  foo bar  |  =>  | foo bar |
 *   - Separator rows: |  -------  |  =>  | --- |
 *     Alignment markers are preserved: :--- ---: :---:
 *
 * Lines inside fenced code blocks (``` ... ```) are skipped entirely,
 * so ASCII art or other pipe-containing content is never touched.
 */
function compactTables(content) {
  let inCodeBlock = false;

  return content.split('\n').map(line => {
    // A line of 3+ backticks (optionally followed by a language tag) opens or
    // closes a fenced code block. Toggle the flag and leave the line as-is.
    if (/^`{3,}/.test(line)) {
      inCodeBlock = !inCodeBlock;
      return line;
    }

    // Inside a code block: never touch the content.
    if (inCodeBlock) return line;

    // Outside a code block: compact table rows only.
    if (!/^\|.+\|$/.test(line)) return line;

    const cells = line.slice(1, -1).split('|');
    const normalized = cells.map(cell => {
      const t = cell.trim();
      // Separator cell: optional colon + dashes + optional colon
      if (/^:?-+:?$/.test(t)) {
        const left  = t.startsWith(':') ? ':' : '';
        const right = t.endsWith(':')   ? ':' : '';
        return ' ' + left + '---' + right + ' ';
      }
      return ' ' + t + ' ';
    }).join('|');
    return '|' + normalized + '|';
  }).join('\n');
}
