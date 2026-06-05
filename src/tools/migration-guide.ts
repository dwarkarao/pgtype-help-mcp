import { migrations, MigrationGuide } from "../data/migrations.js";

function findMigration(from: string, to: string): MigrationGuide | undefined {
  const fromNorm = from.toLowerCase().trim();
  const toNorm = to.toLowerCase().trim();
  return migrations.find(
    (m) => m.from.toLowerCase() === fromNorm && m.to.toLowerCase() === toNorm
  );
}

export function getMigrationGuide(from: string, to: string, pgVersion: number = 18): string {
  const guide = findMigration(from, to);

  if (!guide) {
    // List available migrations
    const available = migrations.map((m) => `  - ${m.from} -> ${m.to}`).join("\n");
    return `No migration guide found for "${from}" -> "${to}".\n\nAvailable migration guides:\n${available}\n\nIf you need a general type change approach, try the check_alter_safety tool with your ALTER TABLE statement.`;
  }

  const lines: string[] = [];
  lines.push(`# ${guide.title}`);
  lines.push("");
  lines.push(`**Risk:** ${guide.risk.toUpperCase()}`);
  lines.push(`**Table rewrite:** ${guide.tableRewrite}`);
  lines.push(`**Lock level:** ${guide.lockLevel}`);
  lines.push(`**Downtime required:** ${guide.downtimeRequired ? "Yes" : "No"}`);
  if (guide.minPgVersion) lines.push(`**Minimum PG version:** ${guide.minPgVersion}`);
  lines.push("");
  lines.push(`## Summary`);
  lines.push(guide.summary);
  lines.push("");

  // Direct approach steps
  lines.push(`## Direct approach`);
  lines.push("");
  for (let i = 0; i < guide.steps.length; i++) {
    const step = guide.steps[i];
    lines.push(`### Step ${i + 1}: ${step.description}`);
    lines.push("");
    lines.push("```sql");
    lines.push(step.sql);
    lines.push("```");
    lines.push("");
    lines.push(`- **Lock:** ${step.lockLevel}`);
    lines.push(`- **Rewrites table:** ${step.rewritesTable ? "Yes" : "No"}`);
    if (step.estimatedTime) lines.push(`- **Estimated time:** ${step.estimatedTime}`);
    if (step.warning) lines.push(`- **Warning:** ${step.warning}`);
    lines.push("");
  }

  // Zero-downtime alternative
  if (guide.zeroDowntimeAlternative && guide.zeroDowntimeAlternative.length > 0) {
    lines.push(`## Zero-downtime alternative`);
    lines.push("");
    for (let i = 0; i < guide.zeroDowntimeAlternative.length; i++) {
      const step = guide.zeroDowntimeAlternative[i];
      lines.push(`### Step ${i + 1}: ${step.description}`);
      lines.push("");
      lines.push("```sql");
      lines.push(step.sql);
      lines.push("```");
      lines.push("");
      lines.push(`- **Lock:** ${step.lockLevel}`);
      lines.push(`- **Rewrites table:** ${step.rewritesTable ? "Yes" : "No"}`);
      if (step.estimatedTime) lines.push(`- **Estimated time:** ${step.estimatedTime}`);
      if (step.warning) lines.push(`- **Warning:** ${step.warning}`);
      lines.push("");
    }
  }

  // Notes
  if (guide.notes.length > 0) {
    lines.push(`## Notes`);
    guide.notes.forEach((n) => lines.push(`- ${n}`));
    lines.push("");
  }

  // Version-specific notes
  if (guide.pgVersionNotes && Object.keys(guide.pgVersionNotes).length > 0) {
    lines.push(`## Version-specific notes`);
    Object.entries(guide.pgVersionNotes).forEach(([ver, note]) => {
      const highlight = parseInt(ver) <= pgVersion ? " (applies to your version)" : "";
      lines.push(`- **PG ${ver}${highlight}:** ${note}`);
    });
    lines.push("");
  }

  return lines.join("\n");
}
