function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isSeparatorRow(row: string[]): boolean {
  return row.length > 0 && row.every((cell) => /^:?-{2,}:?$/.test(cell));
}

function normalizeTables(content: string): string {
  const lines = content.split("\n");
  const output: string[] = [];

  for (let index = 0; index < lines.length; ) {
    if (!/^\s*\|/.test(lines[index])) {
      output.push(lines[index]);
      index += 1;
      continue;
    }

    const block: string[] = [];
    while (index < lines.length && /^\s*\|/.test(lines[index])) {
      block.push(lines[index]);
      index += 1;
    }

    const rows = block.map(parseTableRow);
    const separatorIndex = rows.findIndex(isSeparatorRow);
    const header = separatorIndex > 0 ? rows[separatorIndex - 1] : null;
    const body = separatorIndex >= 0 ? rows.slice(separatorIndex + 1) : rows;

    if (header) {
      for (const row of body) {
        const parts = header
          .map((label, cellIndex) => {
            const value = row[cellIndex]?.trim();
            return value ? `${label.trim()}: ${value}` : "";
          })
          .filter(Boolean);
        if (parts.length > 0) output.push(parts.join("; "));
      }
    } else {
      for (const row of rows) {
        const parts = row.map((cell) => cell.trim()).filter(Boolean);
        if (parts.length > 0) output.push(parts.join("; "));
      }
    }
  }

  return output.join("\n");
}

const HTML_ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&bull;": "•",
};

function normalizeHtml(content: string): string {
  return content
    .replace(/&(?:nbsp|amp|lt|gt|quot|#39|apos|bull);/gi, (entity) => HTML_ENTITIES[entity.toLowerCase()] ?? entity)
    .replace(/<\s*br(?:\s[^>]*)?\s*\/?\s*>/gi, "\n")
    .replace(/<\s*\/?\s*(?:p|div|ul|ol|h[1-6]|tr|blockquote|pre)(?:\s[^>]*)?>/gi, "\n")
    .replace(/<\s*\/\s*li\s*>/gi, "\n")
    .replace(/(^|\n)[ \t]*<\s*li(?:\s[^>]*)?>/gi, "$1")
    .replace(/<\s*li(?:\s[^>]*)?>/gi, "\n")
    .replace(/<\s*\/?\s*(?:span|strong|b|em|i|u|s|code|a|small|sub|sup)(?:\s[^>]*)?\/?\s*>/gi, "");
}

/** Keeps model replies plain text even when the provider emits Markdown or HTML. */
export function toPlainText(content: string): string {
  return normalizeHtml(normalizeTables(content.replace(/\r\n?/g, "\n")))
    .replace(/```[a-zA-Z0-9_-]*\n?/g, "")
    .replace(/```/g, "")
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, "")
    .replace(/^[ \t]{0,3}>[ \t]?/gm, "")
    .replace(/^[ \t]{0,3}(?:---+|\*\*\*+|___+)[ \t]*$/gm, "")
    .replace(/^[ \t]{0,3}(?:[-+*]|\d+\.)[ \t]+/gm, "")
    .replace(/^[ \t]*(?:[•●▪▫◦‣∙·][ \t]*)+/gm, "")
    .replace(/\*\*/g, "")
    .replace(/__(.+?)__/g, "$1")
    .replace(/(^|[^*\n])\*([^\s*\n](?:[^*\n]*[^\s*\n])?)\*(?!\*)/gm, "$1$2")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+|\n+$/g, "");
}
