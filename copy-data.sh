#!/bin/bash
# Copy data files from the parent project into the MCP server's src/data/
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cp "$SCRIPT_DIR/../src/data/types.ts" "$SCRIPT_DIR/src/data/types.ts"
cp "$SCRIPT_DIR/../src/data/migrations.ts" "$SCRIPT_DIR/src/data/migrations.ts"
echo "Data files copied successfully."
