#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { lookupType } from "./tools/lookup-type.js";
import { compareTypes } from "./tools/compare-types.js";
import { checkAlterSafety } from "./tools/check-alter.js";
import { getMigrationGuide } from "./tools/migration-guide.js";
import { lintTable } from "./tools/lint-table.js";
import { detectTypes } from "./tools/detect-types.js";

const server = new McpServer({
  name: "pgtype-help",
  version: "1.0.0",
});

// Tool 1: Lookup a PostgreSQL type
server.tool(
  "lookup_type",
  "Look up a PostgreSQL type by name, slug, or alias. Returns storage size, alignment, range, description, when to use, common mistakes, examples, conversions, and version notes.",
  { name: z.string().describe("Type name, slug, or alias (e.g. 'jsonb', 'INT4', 'double precision', 'bool')") },
  async ({ name }) => {
    const result = lookupType(name);
    return { content: [{ type: "text", text: result }] };
  }
);

// Tool 2: Compare types side by side
server.tool(
  "compare_types",
  "Compare 2 or more PostgreSQL types side by side. Shows storage, alignment, range, category differences, and storage at scale.",
  { types: z.array(z.string()).min(2).describe("Array of type names to compare (e.g. ['integer', 'bigint'] or ['json', 'jsonb'])") },
  async ({ types }) => {
    const result = compareTypes(types);
    return { content: [{ type: "text", text: result }] };
  }
);

// Tool 3: Check ALTER TABLE safety
server.tool(
  "check_alter_safety",
  "Analyze an ALTER TABLE statement for safety: lock level, table rewrite risk, estimated time, and safer alternatives. Version-aware (PG11+ instant defaults, PG12+ CHECK trick).",
  {
    sql: z.string().describe("The ALTER TABLE SQL statement to analyze"),
    pg_version: z.number().optional().describe("PostgreSQL version (default: 18). Affects advice for version-specific features."),
  },
  async ({ sql, pg_version }) => {
    const result = checkAlterSafety(sql, pg_version ?? 18);
    return { content: [{ type: "text", text: result }] };
  }
);

// Tool 4: Migration guide
server.tool(
  "migration_guide",
  "Get a full migration guide for changing a column from one type to another. Includes steps, lock levels, rewrite info, zero-downtime alternatives, and version-specific notes.",
  {
    from: z.string().describe("Source type name (e.g. 'integer')"),
    to: z.string().describe("Target type name (e.g. 'bigint')"),
    pg_version: z.number().optional().describe("PostgreSQL version (default: 18). Highlights version-relevant notes."),
  },
  async ({ from, to, pg_version }) => {
    const result = getMigrationGuide(from, to, pg_version ?? 18);
    return { content: [{ type: "text", text: result }] };
  }
);

// Tool 5: Lint CREATE TABLE
server.tool(
  "lint_table",
  "Lint a CREATE TABLE statement for common PostgreSQL anti-patterns. Checks for: SERIAL (use IDENTITY), VARCHAR(255) (use TEXT), TIMESTAMP without TZ, MONEY type, CHAR(n>3), FLOAT/REAL, missing NOT NULL on common columns.",
  {
    sql: z.string().describe("The CREATE TABLE SQL statement to lint"),
    pg_version: z.number().optional().describe("PostgreSQL version (default: 18)"),
  },
  async ({ sql, pg_version }) => {
    const result = lintTable(sql, pg_version ?? 18);
    return { content: [{ type: "text", text: result }] };
  }
);

// Tool 6: Detect types from values
server.tool(
  "detect_types",
  "Detect the best PostgreSQL types for sample values. Recognizes UUIDs, dates/timestamps, integers, floats, IPs, MACs, JSON, booleans, emails, URLs, and plain text.",
  {
    values: z.array(z.string()).min(1).describe("Array of sample values to analyze (e.g. ['2024-01-15T10:30:00Z', '192.168.1.1', 'true'])"),
  },
  async ({ values }) => {
    const result = detectTypes(values);
    return { content: [{ type: "text", text: result }] };
  }
);

// Start the server
const transport = new StdioServerTransport();
await server.connect(transport);
