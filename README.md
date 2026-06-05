# pgtype-help MCP Server

A Model Context Protocol server that gives any LLM accurate PostgreSQL type advice. Instead of the model guessing storage sizes, lock levels, or migration steps, it queries curated data verified against PostgreSQL source code.

## What it does

Six tools, each answering a different question:

| Tool | You ask something like... |
|------|--------------------------|
| `lookup_type` | "Tell me about jsonb" or "What's the storage for UUID?" |
| `compare_types` | "Compare integer vs bigint" or "json vs jsonb differences" |
| `check_alter_safety` | "Is this ALTER safe?" + paste your ALTER TABLE |
| `migration_guide` | "How do I migrate integer to bigint safely?" |
| `lint_table` | "Anything wrong with this table?" + paste CREATE TABLE |
| `detect_types` | "What PG type fits these values?" + sample data |

All tools accept an optional `pg_version` parameter (default: 18). Advice adjusts for version-specific features like instant defaults (PG 11+), NOT VALID CHECK trick (PG 12+), and UUIDv7 (PG 18).

### Version-specific notes

The `lookup_type` tool includes `pgVersionNotes` — per-type changelog entries sourced from PostgreSQL Release Notes (PG 14–18). This powers version upgrade analysis: given a schema and two PG versions, you can identify what's new, changed, or improved for each column type.

## Setup

```bash
git clone https://github.com/dwarkarao/pgtype-help-mcp.git
cd pgtype-help-mcp
npm install
npm run build
```

## Connecting to your LLM

### Claude Code (CLI, VS Code, JetBrains)

Add to `.claude/settings.json` (project-level) or `~/.claude/settings.json` (global):

```json
{
  "mcpServers": {
    "pgtype-help": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server/dist/index.js"]
    }
  }
}
```

Restart Claude Code. The tools appear automatically.

### Claude Desktop

Edit `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `%APPDATA%\Claude\claude_desktop_config.json` (Windows):

```json
{
  "mcpServers": {
    "pgtype-help": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server/dist/index.js"]
    }
  }
}
```

Restart Claude Desktop.

### Kiro (Amazon)

Add to your workspace's `.kiro/settings.json`:

```json
{
  "mcpServers": {
    "pgtype-help": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server/dist/index.js"]
    }
  }
}
```

### Cursor

Add to `.cursor/mcp.json` in your project root:

```json
{
  "mcpServers": {
    "pgtype-help": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server/dist/index.js"]
    }
  }
}
```

### Windsurf

Add to `~/.codeium/windsurf/mcp_config.json`:

```json
{
  "mcpServers": {
    "pgtype-help": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server/dist/index.js"]
    }
  }
}
```

### OpenAI (ChatGPT, Codex)

OpenAI does not natively support MCP yet. Options:

1. **mcp-bridge**: Use an open-source MCP-to-OpenAI bridge that exposes MCP tools as OpenAI function calls. See [mcp-openai-bridge](https://github.com/anthropics/model-context-protocol) for community adapters.
2. **Custom wrapper**: Call the MCP server from your own code and feed results into OpenAI's API as tool outputs.

### Gemini (Google)

Gemini does not natively support MCP yet. Same bridge approach as OpenAI applies — run the MCP server locally and feed tool results into Gemini's function calling API.

### Via npx (no local clone needed)

Once published to npm, any of the above configs can use:

```json
{
  "mcpServers": {
    "pgtype-help": {
      "command": "npx",
      "args": ["pgtype-help-mcp"]
    }
  }
}
```

## Keeping it up to date

The MCP server's accuracy comes from curated data files in the parent project:

- `../src/data/types.ts` — 44 PostgreSQL types with storage, alignment, version notes
- `../src/data/migrations.ts` — 11 migration guides with steps and lock analysis

When the parent data changes, rebuild the MCP server to pick up updates:

```bash
cd mcp-server
npm run build
```

This runs `copy-data.sh` (copies fresh data from parent) then compiles. No other steps needed.

### After updating

- **Local usage**: Restart your LLM client (Claude Code, Kiro, etc.) to pick up the new server binary. Some clients hot-reload MCP servers automatically.
- **Published to npm**: Run `npm version patch && npm publish` to push the update. Users with `npx` configs get it automatically on next invocation.

### What triggers a data update

Rebuild the MCP server whenever you:
- Add or edit a type in `src/data/types.ts`
- Add or edit a migration guide in `src/data/migrations.ts`
- Fix a factual error (storage size, alignment, PG version note)
- Add support for a new PostgreSQL version

### Versioning strategy

- **Patch** (1.0.x): Data corrections, new types added, migration guide additions
- **Minor** (1.x.0): New tools added, existing tool output format changes
- **Major** (x.0.0): Breaking changes to tool names or input parameters

## Example interactions

Once connected, you can ask your LLM naturally:

> "What type should I use for money amounts?"
> → LLM calls `lookup_type({ name: "numeric" })` and explains with verified facts

> "Is it safe to add a NOT NULL column to a 50M row table on PG 15?"
> → LLM calls `check_alter_safety({ sql: "ALTER TABLE ... SET NOT NULL", pg_version: 15 })`

> "Review this schema" + paste CREATE TABLE
> → LLM calls `lint_table({ sql: "..." })` and reports issues

The LLM handles understanding your question. The MCP server provides the verified answer.

## Development

```bash
npm run dev      # TypeScript watch mode
npm run start    # Run the compiled server
npm run build    # Full rebuild (copy data + compile)
```
