interface AlterAnalysis {
  operation: string;
  lockLevel: string;
  rewritesTable: boolean;
  estimatedTime: string;
  saferAlternative?: string;
  notes: string[];
}

export function checkAlterSafety(sql: string, pgVersion: number = 18): string {
  const normalized = sql.trim().replace(/\s+/g, " ").toUpperCase();
  const analyses: AlterAnalysis[] = [];

  // SET NOT NULL
  if (normalized.includes("SET NOT NULL")) {
    const analysis: AlterAnalysis = {
      operation: "SET NOT NULL",
      lockLevel: "ACCESS EXCLUSIVE",
      rewritesTable: false,
      estimatedTime: "Full table scan (seconds to minutes depending on table size)",
      notes: [
        "Requires scanning every row to verify no NULLs exist.",
        "Holds ACCESS EXCLUSIVE lock for the entire scan duration.",
      ],
    };

    if (pgVersion >= 12) {
      analysis.saferAlternative = `-- PG12+ safer approach: validate separately
ALTER TABLE my_table ADD CONSTRAINT col_not_null CHECK (col IS NOT NULL) NOT VALID;
-- This is instant (no scan, no long lock)

ALTER TABLE my_table VALIDATE CONSTRAINT col_not_null;
-- This scans but only holds SHARE UPDATE EXCLUSIVE lock (reads OK, writes OK)

-- Once validated, you can convert to real NOT NULL (PG12+):
ALTER TABLE my_table ALTER COLUMN col SET NOT NULL;
-- PG12+ recognizes the validated CHECK and skips the scan!`;
      analysis.notes.push(
        "On PG12+, if a validated CHECK (col IS NOT NULL) constraint exists, SET NOT NULL is instant."
      );
    }

    analyses.push(analysis);
  }

  // ALTER TYPE (change column type)
  if (normalized.includes("TYPE ") && normalized.includes("ALTER COLUMN")) {
    const typeMatch = sql.match(/TYPE\s+(\w+)/i);
    const colMatch = sql.match(/ALTER\s+COLUMN\s+(\w+)/i);
    const newType = typeMatch?.[1]?.toUpperCase() || "UNKNOWN";
    const colName = colMatch?.[1] || "column";

    // Determine if rewrite is needed
    const noRewriteCasts = [
      // varchar length increase is instant
      { pattern: /VARCHAR\s*\(\d+\)/i, note: "Increasing VARCHAR length is instant (metadata only)" },
      // numeric precision increase may be instant
      { pattern: /NUMERIC/i, note: "Increasing NUMERIC precision is usually instant" },
    ];

    const binaryCompatible = ["VARCHAR", "TEXT"]; // text family casts without rewrite

    let rewritesTable = true;
    let estimatedTime = "~1 min per 10M rows (full table rewrite)";
    const notes: string[] = [];

    // Check for no-rewrite cases
    if (normalized.includes("VARCHAR") && !normalized.includes("VARCHAR(")) {
      // Removing length constraint: varchar(n) -> varchar or text
      rewritesTable = false;
      estimatedTime = "Instant (metadata only)";
      notes.push("Removing or increasing VARCHAR length limit is instant — no rewrite needed.");
    } else if (
      (normalized.includes("VARCHAR") || normalized.includes("TEXT")) &&
      !normalized.includes("INTEGER") &&
      !normalized.includes("BIGINT")
    ) {
      // text family conversions often instant
      rewritesTable = false;
      estimatedTime = "Instant (binary compatible)";
      notes.push("Conversions within the text family (text, varchar, char) are binary-compatible.");
    } else {
      notes.push(
        `Changing column type to ${newType} likely requires a full table rewrite.`,
        "All indexes on this column will be rebuilt.",
        "Consider a zero-downtime approach: add new column, backfill, swap."
      );
    }

    analyses.push({
      operation: `ALTER COLUMN ${colName} TYPE ${newType}`,
      lockLevel: "ACCESS EXCLUSIVE",
      rewritesTable,
      estimatedTime,
      saferAlternative: rewritesTable
        ? `-- Zero-downtime column type change:
-- 1. Add new column with target type
ALTER TABLE my_table ADD COLUMN ${colName}_new ${newType};
-- 2. Add trigger to keep both columns in sync
-- 3. Backfill in batches:
UPDATE my_table SET ${colName}_new = ${colName}::${newType} WHERE id BETWEEN $1 AND $2;
-- 4. Swap columns:
ALTER TABLE my_table RENAME COLUMN ${colName} TO ${colName}_old;
ALTER TABLE my_table RENAME COLUMN ${colName}_new TO ${colName};
-- 5. Drop old column after verification`
        : undefined,
      notes,
    });
  }

  // ADD COLUMN with DEFAULT
  if (normalized.includes("ADD COLUMN") && normalized.includes("DEFAULT")) {
    // Only VOLATILE defaults force a rewrite. NOW()/CURRENT_TIMESTAMP are STABLE,
    // so they take the instant metadata-only path on PG11+.
    const isVolatile =
      normalized.includes("CLOCK_TIMESTAMP") ||
      normalized.includes("RANDOM()") ||
      normalized.includes("GEN_RANDOM") ||
      normalized.includes("UUID_GENERATE");

    const analysis: AlterAnalysis = {
      operation: "ADD COLUMN ... DEFAULT",
      lockLevel: "ACCESS EXCLUSIVE (brief)",
      rewritesTable: false,
      estimatedTime: "Instant (metadata only)",
      notes: [],
    };

    if (pgVersion >= 11) {
      if (isVolatile) {
        analysis.rewritesTable = true;
        analysis.estimatedTime = "Full table rewrite (volatile default)";
        analysis.notes.push(
          "Volatile defaults (clock_timestamp(), random(), gen_random_uuid(), etc.) force a table rewrite even on PG11+.",
          "NOW() is STABLE (not volatile) — DEFAULT NOW() is instant.",
          "Consider using a trigger or application-level default instead."
        );
      } else {
        analysis.notes.push(
          "PG11+ supports instant ADD COLUMN with non-volatile DEFAULT (no rewrite).",
          "NOW() and CURRENT_TIMESTAMP are STABLE, so they qualify for the instant path too.",
          "The default is stored in pg_attribute and applied on read."
        );
      }
    } else {
      analysis.rewritesTable = true;
      analysis.estimatedTime = "Full table rewrite (PG < 11)";
      analysis.notes.push("Before PG11, ADD COLUMN with DEFAULT always required a table rewrite.");
    }

    analyses.push(analysis);
  }

  // ADD COLUMN without DEFAULT (always instant)
  if (
    normalized.includes("ADD COLUMN") &&
    !normalized.includes("DEFAULT") &&
    !analyses.some((a) => a.operation.includes("ADD COLUMN"))
  ) {
    analyses.push({
      operation: "ADD COLUMN (nullable, no default)",
      lockLevel: "ACCESS EXCLUSIVE (brief)",
      rewritesTable: false,
      estimatedTime: "Instant (metadata only)",
      notes: ["Adding a nullable column with no default is always instant."],
    });
  }

  // DROP COLUMN
  if (normalized.includes("DROP COLUMN")) {
    analyses.push({
      operation: "DROP COLUMN",
      lockLevel: "ACCESS EXCLUSIVE (brief)",
      rewritesTable: false,
      estimatedTime: "Instant (marks column invisible)",
      notes: [
        "DROP COLUMN only marks the column as dropped in the catalog.",
        "Space is not reclaimed until VACUUM FULL or the table is rewritten.",
        "Very fast regardless of table size.",
      ],
    });
  }

  // ADD CONSTRAINT ... NOT VALID
  if (normalized.includes("NOT VALID")) {
    analyses.push({
      operation: "ADD CONSTRAINT ... NOT VALID",
      lockLevel: "ACCESS EXCLUSIVE (brief)",
      rewritesTable: false,
      estimatedTime: "Instant (no row scanning)",
      notes: [
        "NOT VALID skips validation of existing rows.",
        "New inserts/updates will still be checked.",
        "Use VALIDATE CONSTRAINT later to verify existing rows (takes SHARE UPDATE EXCLUSIVE lock).",
      ],
    });
  }

  // VALIDATE CONSTRAINT
  if (normalized.includes("VALIDATE CONSTRAINT") && !normalized.includes("NOT VALID")) {
    analyses.push({
      operation: "VALIDATE CONSTRAINT",
      lockLevel: "SHARE UPDATE EXCLUSIVE",
      rewritesTable: false,
      estimatedTime: "Full table scan, but concurrent reads AND writes are allowed",
      notes: [
        "Only takes SHARE UPDATE EXCLUSIVE lock — does not block reads or writes.",
        "Only blocks other schema changes and VACUUM.",
        "Safe to run on production without downtime.",
      ],
    });
  }

  // If nothing matched
  if (analyses.length === 0) {
    return `Could not determine the specific ALTER operation from the provided SQL.\n\nSupported operations:\n- SET NOT NULL\n- ALTER COLUMN ... TYPE ...\n- ADD COLUMN (with/without DEFAULT)\n- DROP COLUMN\n- ADD CONSTRAINT ... NOT VALID\n- VALIDATE CONSTRAINT\n\nPlease provide a specific ALTER TABLE statement.`;
  }

  // Format output
  const lines: string[] = [];
  lines.push(`# ALTER Safety Analysis`);
  lines.push(`**PostgreSQL version:** ${pgVersion}`);
  lines.push("");

  for (const a of analyses) {
    lines.push(`## ${a.operation}`);
    lines.push("");
    lines.push(`| Property | Value |`);
    lines.push(`|----------|-------|`);
    lines.push(`| Lock level | ${a.lockLevel} |`);
    lines.push(`| Rewrites table | ${a.rewritesTable ? "YES" : "No"} |`);
    lines.push(`| Estimated time | ${a.estimatedTime} |`);
    lines.push("");

    if (a.notes.length > 0) {
      lines.push("**Notes:**");
      a.notes.forEach((n) => lines.push(`- ${n}`));
      lines.push("");
    }

    if (a.saferAlternative) {
      lines.push("**Safer alternative:**");
      lines.push("```sql");
      lines.push(a.saferAlternative);
      lines.push("```");
      lines.push("");
    }
  }

  return lines.join("\n");
}
