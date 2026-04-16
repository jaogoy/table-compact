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
 */
function compactTables(content) {
  return content.replace(/^\|(.+)\|$/gm, (match) => {
    const cells = match.slice(1, -1).split('|');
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
  });
}
