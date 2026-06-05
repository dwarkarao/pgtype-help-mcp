import { types, PgType } from "../data/types.js";

const typesList = Object.values(types);

/**
 * Resolve a type by name, slug, or alias (case-insensitive).
 */
function findType(name: string): PgType | undefined {
  const needle = name.toLowerCase().trim();
  return typesList.find(
    (t) =>
      t.name.toLowerCase() === needle ||
      t.slug.toLowerCase() === needle ||
      t.aliases.some((a: string) => a.toLowerCase() === needle)
  );
}

export function lookupType(name: string): string {
  const t = findType(name);
  if (!t) {
    return `No PostgreSQL type found matching "${name}".\n\nTry common names like: integer, bigint, text, jsonb, uuid, timestamptz, numeric, boolean, inet, bytea.`;
  }

  const lines: string[] = [];
  lines.push(`# ${t.name}`);
  lines.push("");
  lines.push(`**Category:** ${t.category}`);
  lines.push(`**Storage:** ${t.bytes === "variable" ? "variable" : `${t.bytes} bytes`}`);
  lines.push(`**Alignment:** ${t.alignment}-byte`);
  if (t.range) lines.push(`**Range:** ${t.range}`);
  if (t.aliases.length > 0) lines.push(`**Aliases:** ${t.aliases.join(", ")}`);
  lines.push("");
  lines.push(`## Description`);
  lines.push(t.description);

  if (t.whenToUse.length > 0) {
    lines.push("");
    lines.push(`## When to use`);
    t.whenToUse.forEach((w) => lines.push(`- ${w}`));
  }

  if (t.commonMistakes.length > 0) {
    lines.push("");
    lines.push(`## Common mistakes`);
    t.commonMistakes.forEach((m) => lines.push(`- ${m}`));
  }

  if (t.examples) {
    lines.push("");
    lines.push(`## Examples`);
    lines.push("```sql");
    lines.push(t.examples);
    lines.push("```");
  }

  if (t.conversions.length > 0) {
    lines.push("");
    lines.push(`## Conversions`);
    t.conversions.forEach((c) => {
      lines.push(`- → **${c.to}** (${c.safety}): ${c.note}`);
    });
  }

  if (t.storageAtScale.length > 0) {
    lines.push("");
    lines.push(`## Storage at scale`);
    lines.push("| Rows | Size |");
    lines.push("|------|------|");
    t.storageAtScale.forEach((s) => {
      lines.push(`| ${s.rows} | ${s.size} |`);
    });
  }

  if (t.pgVersionNotes && Object.keys(t.pgVersionNotes).length > 0) {
    lines.push("");
    lines.push(`## Version notes`);
    Object.entries(t.pgVersionNotes).forEach(([ver, note]) => {
      lines.push(`- **PG ${ver}:** ${note}`);
    });
  }

  lines.push("");
  lines.push(`**Docs:** ${t.docsUrl}`);

  return lines.join("\n");
}
