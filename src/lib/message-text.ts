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

/** Keeps model replies plain text even when the provider emits Markdown. */
export function toPlainText(content: string): string {
  return normalizeTables(content)
    .replace(/```[a-zA-Z0-9_-]*\n?/g, "")
    .replace(/```/g, "")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/^\s{0,3}(?:---+|\*\*\*+|___+)\s*$/gm, "")
    .replace(/^\s{0,3}(?:[-+*]|\d+\.)\s+/gm, "")
    .replace(/\*\*/g, "")
    .replace(/__(.+?)__/g, "$1")
    .replace(/(^|[^*\n])\*([^\s*\n](?:[^*\n]*[^\s*\n])?)\*(?!\*)/gm, "$1$2")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\n{3,}/g, "\n\n");
}
