#!/bin/bash
# Copy data files from the parent project into the MCP server's src/data/
# If parent project doesn't exist (standalone clone), skip — data is already committed.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PARENT_DATA="$SCRIPT_DIR/../src/data"

if [ -f "$PARENT_DATA/types.ts" ] && [ -f "$PARENT_DATA/migrations.ts" ]; then
  cp "$PARENT_DATA/types.ts" "$SCRIPT_DIR/src/data/types.ts"
  cp "$PARENT_DATA/migrations.ts" "$SCRIPT_DIR/src/data/migrations.ts"
  echo "Data files copied from parent project."
else
  echo "Parent project not found — using committed data files."
fi
