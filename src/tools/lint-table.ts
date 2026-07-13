interface LintIssue {
  severity: "danger" | "warning" | "info";
  column: string;
  message: string;
  suggestion: string;
  fix?: string;
}

/**
 * Extract the column-definition body from a CREATE TABLE statement.
 * Handles schema-qualified names, IF NOT EXISTS, quoted identifiers,
 * UNLOGGED/TEMP tables, and PARTITION BY / INHERITS / WITH / TABLESPACE
 * clauses after the closing paren (depth-aware, not greedy).
 */
function extractTableBody(sql: string): string | null {
  const headerMatch = sql.match(
    /CREATE\s+(?:UNLOGGED\s+|TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"[^"]+"|[\w.]+)\s*\(/i
  );
  if (!headerMatch) return null;

  const start = (headerMatch.index ?? 0) + headerMatch[0].length;
  let depth = 1;
  let i = start;
  while (i < sql.length && depth > 0) {
    if (sql[i] === "(") depth++;
    else if (sql[i] === ")") depth--;
    i++;
  }
  if (depth !== 0) return null;
  return sql.slice(start, i - 1);
}

/**
 * Normalize verbose pg_dump type spellings to canonical short forms so
 * rules written against "varchar(255)" also match "character varying(255)".
 * Timestamp/time precision like timestamp(6) is stripped.
 */
function normalizeTypeName(def: string): string {
  return def
    .replace(/character\s+varying/gi, "varchar")
    .replace(/\bcharacter\b/gi, "char")
    .replace(/timestamp\s*(\(\d+\))?\s+without\s+time\s+zone/gi, "timestamp")
    .replace(/timestamp\s*(\(\d+\))?\s+with\s+time\s+zone/gi, "timestamptz")
    .replace(/\btime\s*(\(\d+\))?\s+without\s+time\s+zone/gi, "time")
    .replace(/\btime\s*(\(\d+\))?\s+with\s+time\s+zone/gi, "timetz")
    .replace(/timestamp\s*\(\d+\)/gi, "timestamp");
}

export function lintTable(sql: string, pgVersion: number = 18): string {
  const issues: LintIssue[] = [];

  const body = extractTableBody(sql);
  if (body === null) {
    return "Could not parse CREATE TABLE statement. Please provide a valid CREATE TABLE SQL.";
  }

  // Split by commas that are not inside parentheses
  const columns = splitColumns(body);

  for (const colDef of columns) {
    const trimmed = normalizeTypeName(colDef.replace(/\s+/g, " ").trim());
    const upperStart = trimmed.toUpperCase();
    if (!trimmed || upperStart.startsWith("CONSTRAINT") || upperStart.startsWith("PRIMARY KEY") || upperStart.startsWith("UNIQUE") || upperStart.startsWith("FOREIGN KEY") || upperStart.startsWith("CHECK") || upperStart.startsWith("EXCLUDE") || upperStart.startsWith("LIKE")) {
      continue;
    }

    const parts = trimmed.split(/\s+/);
    const colName = parts[0]?.replace(/"/g, "") || "unknown";
    const colUpper = trimmed.toUpperCase();

    // SERIAL -> suggest IDENTITY
    if (/\bSERIAL\b/i.test(colUpper) || /\bBIGSERIAL\b/i.test(colUpper) || /\bSMALLSERIAL\b/i.test(colUpper)) {
      const serialType = colUpper.includes("BIGSERIAL") ? "BIGSERIAL" : colUpper.includes("SMALLSERIAL") ? "SMALLSERIAL" : "SERIAL";
      const identityType = serialType === "BIGSERIAL" ? "BIGINT" : serialType === "SMALLSERIAL" ? "SMALLINT" : "INTEGER";
      issues.push({
        severity: "warning",
        column: colName,
        message: `${serialType} is a legacy pseudo-type that creates an implicit sequence with loose ownership.`,
        suggestion: `Use IDENTITY column instead: ${colName} ${identityType} GENERATED ALWAYS AS IDENTITY`,
        fix: `${colName} ${identityType} GENERATED ALWAYS AS IDENTITY`,
      });
    }

    // VARCHAR(255) -> suggest TEXT
    if (/VARCHAR\s*\(\s*255\s*\)/i.test(colUpper)) {
      issues.push({
        severity: "warning",
        column: colName,
        message: "VARCHAR(255) is a MySQL-ism. In PostgreSQL, VARCHAR(255) and TEXT have identical performance.",
        suggestion: "Use TEXT (no arbitrary length limit) or a CHECK constraint for domain-specific limits.",
        fix: `${colName} TEXT`,
      });
    }

    // TIMESTAMP without TZ
    if (/\bTIMESTAMP\b/i.test(colUpper) && !/\bTIMESTAMPTZ\b/i.test(colUpper) && !/WITH\s+TIME\s+ZONE/i.test(colUpper) && !/WITHOUT\s+TIME\s+ZONE/i.test(colUpper)) {
      issues.push({
        severity: "danger",
        column: colName,
        message: "TIMESTAMP (without time zone) silently drops timezone info. This causes bugs when servers move or daylight saving changes.",
        suggestion: "Use TIMESTAMPTZ (TIMESTAMP WITH TIME ZONE) — it stores UTC and converts on display.",
        fix: `${colName} TIMESTAMPTZ`,
      });
    }

    // Explicit WITHOUT TIME ZONE
    if (/WITHOUT\s+TIME\s+ZONE/i.test(colUpper)) {
      issues.push({
        severity: "danger",
        column: colName,
        message: "TIMESTAMP WITHOUT TIME ZONE silently drops timezone info. This causes bugs when servers move or daylight saving changes.",
        suggestion: "Use TIMESTAMPTZ (TIMESTAMP WITH TIME ZONE) — it stores UTC and converts on display.",
        fix: `${colName} TIMESTAMPTZ`,
      });
    }

    // MONEY type
    if (/\bMONEY\b/i.test(colUpper)) {
      issues.push({
        severity: "danger",
        column: colName,
        message: "MONEY type has locale-dependent formatting, rounding issues, and limited precision. It's widely considered broken.",
        suggestion: "Use NUMERIC(precision, scale) for monetary values. E.g., NUMERIC(12,2) for dollars.",
        fix: `${colName} NUMERIC(12,2)`,
      });
    }

    // CHAR(n) where n > 3
    const charMatch = colUpper.match(/\bCHAR\s*\(\s*(\d+)\s*\)/);
    if (charMatch && !colUpper.includes("VARCHAR")) {
      const len = parseInt(charMatch[1]);
      if (len > 3) {
        issues.push({
          severity: "info",
          column: colName,
          message: `CHAR(${len}) pads with spaces to fixed width. This wastes storage and causes subtle comparison bugs.`,
          suggestion: "Use VARCHAR or TEXT instead. CHAR is only appropriate for fixed codes like country codes (CHAR(2)).",
          fix: `${colName} VARCHAR(${len})`,
        });
      }
    }

    // FLOAT / REAL
    if (/\bFLOAT\b/i.test(colUpper) || /\bREAL\b/i.test(colUpper) || /\bFLOAT4\b/i.test(colUpper) || /\bFLOAT8\b/i.test(colUpper)) {
      issues.push({
        severity: "info",
        column: colName,
        message: "FLOAT/REAL uses IEEE 754 binary floating point — inexact representation causes rounding errors.",
        suggestion: "Use NUMERIC for exact values (money, measurements). Use DOUBLE PRECISION if you need float performance for scientific computing.",
        fix: `${colName} NUMERIC`,
      });
    }

    // DEFAULT nextval() — the old SERIAL pattern (how pg_dump emits SERIAL)
    if (/DEFAULT\s+nextval\s*\(/i.test(trimmed)) {
      const identityType = /\bBIGINT\b/i.test(colUpper) ? "BIGINT" : /\bSMALLINT\b/i.test(colUpper) ? "SMALLINT" : "INTEGER";
      issues.push({
        severity: "warning",
        column: colName,
        message: `DEFAULT nextval() is the old SERIAL pattern. PG ${pgVersion} supports IDENTITY columns.`,
        suggestion: "Use GENERATED ALWAYS AS IDENTITY — same auto-increment behavior, but the sequence is owned by the column (no orphan sequences on DROP).",
        fix: `${colName} ${identityType} GENERATED ALWAYS AS IDENTITY`,
      });
    }

    // INTEGER PK overflow risk (only when it's actually a PK-generating column)
    if (/\b(INTEGER|INT|INT4)\b/i.test(colUpper) && /_id\s*$/i.test(colName)) {
      if (/DEFAULT\s+nextval|PRIMARY\s+KEY/i.test(trimmed)) {
        issues.push({
          severity: "info",
          column: colName,
          message: "INTEGER PK tops out at ~2.1 billion rows. High-write tables can hit this.",
          suggestion: "Use BIGINT for PKs on tables expected to grow past tens of millions of rows. Costs only 4 extra bytes.",
        });
      }
    }

    // Email column with VARCHAR too short (RFC 5321 allows 254 chars)
    if (/\bemail\b/i.test(colName)) {
      const emailVarchar = colUpper.match(/VARCHAR\s*\(\s*(\d+)\s*\)/);
      if (emailVarchar) {
        const emailLen = parseInt(emailVarchar[1]);
        if (emailLen < 254) {
          issues.push({
            severity: "info",
            column: colName,
            message: `VARCHAR(${emailLen}) may truncate valid emails. RFC 5321 allows up to 254 characters.`,
            suggestion: "Use TEXT with a CHECK constraint, or at minimum VARCHAR(254).",
          });
        }
      }
    }

    // Password column with VARCHAR too short for modern hashes
    if (/password/i.test(colName)) {
      const passVarchar = colUpper.match(/VARCHAR\s*\(\s*(\d+)\s*\)/);
      if (passVarchar) {
        const passLen = parseInt(passVarchar[1]);
        if (passLen < 72) {
          issues.push({
            severity: "warning",
            column: colName,
            message: `VARCHAR(${passLen}) for a password column suggests weak hashing. bcrypt produces 60 chars, argon2 ~97.`,
            suggestion: "Use TEXT for hashed passwords, or at minimum VARCHAR(255). Never store plaintext.",
          });
        }
      }
    }

    // Missing NOT NULL on common columns
    const notNullCandidates = ["created_at", "updated_at", "email", "name", "status", "type"];
    const prefixCandidates = ["is_", "has_"];

    const shouldHaveNotNull =
      notNullCandidates.includes(colName.toLowerCase()) ||
      prefixCandidates.some((p) => colName.toLowerCase().startsWith(p));

    if (shouldHaveNotNull && !/\bNOT\s+NULL\b/i.test(colUpper)) {
      issues.push({
        severity: "info",
        column: colName,
        message: `Column "${colName}" is typically NOT NULL in production schemas. NULL adds ambiguity to queries.`,
        suggestion: "Add NOT NULL constraint (with a DEFAULT if appropriate).",
      });
    }
  }

  // Format output
  if (issues.length === 0) {
    return "No issues found. The table definition looks good!";
  }

  const lines: string[] = [];
  lines.push(`# Lint Results`);
  lines.push(`**PostgreSQL version:** ${pgVersion}`);
  lines.push(`**Issues found:** ${issues.length}`);
  lines.push("");

  const dangerIssues = issues.filter((i) => i.severity === "danger");
  const warningIssues = issues.filter((i) => i.severity === "warning");
  const infoIssues = issues.filter((i) => i.severity === "info");

  if (dangerIssues.length > 0) {
    lines.push(`## DANGER (${dangerIssues.length})`);
    lines.push("");
    for (const issue of dangerIssues) {
      lines.push(`### Column: \`${issue.column}\``);
      lines.push(issue.message);
      lines.push(`**Suggestion:** ${issue.suggestion}`);
      if (issue.fix) lines.push(`**Fix:** \`${issue.fix}\``);
      lines.push("");
    }
  }

  if (warningIssues.length > 0) {
    lines.push(`## WARNING (${warningIssues.length})`);
    lines.push("");
    for (const issue of warningIssues) {
      lines.push(`### Column: \`${issue.column}\``);
      lines.push(issue.message);
      lines.push(`**Suggestion:** ${issue.suggestion}`);
      if (issue.fix) lines.push(`**Fix:** \`${issue.fix}\``);
      lines.push("");
    }
  }

  if (infoIssues.length > 0) {
    lines.push(`## INFO (${infoIssues.length})`);
    lines.push("");
    for (const issue of infoIssues) {
      lines.push(`### Column: \`${issue.column}\``);
      lines.push(issue.message);
      lines.push(`**Suggestion:** ${issue.suggestion}`);
      if (issue.fix) lines.push(`**Fix:** \`${issue.fix}\``);
      lines.push("");
    }
  }

  return lines.join("\n");
}

/**
 * Split column definitions by commas, respecting parentheses nesting.
 */
function splitColumns(body: string): string[] {
  const result: string[] = [];
  let depth = 0;
  let current = "";

  for (const char of body) {
    if (char === "(") {
      depth++;
      current += char;
    } else if (char === ")") {
      depth--;
      current += char;
    } else if (char === "," && depth === 0) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }

  if (current.trim()) {
    result.push(current);
  }

  return result;
}
