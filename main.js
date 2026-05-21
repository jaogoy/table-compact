const { Plugin, TFile } = require('obsidian');

const DEBOUNCE_MS = 5000;

module.exports = class TableCompactPlugin extends Plugin {
  async onload() {
    const timers = new Map(); // filePath -> debounce timer id

    this.registerEvent(
      this.app.vault.on('modify', (file) => {
        if (!(file instanceof TFile)) return;
        if (file.extension !== 'md') return;

        if (timers.has(file.path)) clearTimeout(timers.get(file.path));
        timers.set(file.path, setTimeout(() => runCompact(file), DEBOUNCE_MS));
      })
    );

    const runCompact = async (file) => {
      timers.delete(file.path);

      const content = await this.app.vault.read(file);
      const newContent = compactTables(content);

      // If content is already compact, nothing to write.
      // This also naturally breaks the write→modify→debounce loop:
      // after our own vault.modify fires a modify event, the next run
      // reads back the already-compacted content, hits this check, and stops.
      if (newContent === content) return;

      // vault.read() is async and yields the event loop. If the user made
      // new edits during that time, a new debounce timer was set in `timers`.
      // Discard this stale write — the newer timer will handle the latest content.
      if (timers.has(file.path)) return;

      await this.app.vault.modify(file, newContent);
    };

    console.log('Table Compact plugin loaded');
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
