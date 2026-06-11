export type LockLevel = 'none' | 'share' | 'exclusive';
export type Rewrite = 'no' | 'yes' | 'depends';

export interface MigrationStep {
  sql: string;
  description: string;
  lockLevel: LockLevel;
  rewritesTable: boolean;
  estimatedTime?: string;
  warning?: string;
}

export interface MigrationGuide {
  id: string;
  title: string;
  from: string;
  to: string;
  category: 'widen' | 'narrow' | 'change' | 'constraint' | 'add-column';
  tableRewrite: Rewrite;
  lockLevel: LockLevel;
  minPgVersion?: number;
  summary: string;
  risk: 'low' | 'medium' | 'high';
  downtimeRequired: boolean;
  steps: MigrationStep[];
  zeroDowntimeAlternative?: MigrationStep[];
  notes: string[];
  pgVersionNotes?: Record<string, string>;
}

export const migrations: MigrationGuide[] = [
  // ═══════════════════════════════════════════════════════════════
  // WIDENING (safe, usually instant)
  // ═══════════════════════════════════════════════════════════════
  {
    id: 'int-to-bigint',
    title: 'INTEGER → BIGINT',
    from: 'integer',
    to: 'bigint',
    category: 'widen',
    tableRewrite: 'yes',
    lockLevel: 'exclusive',
    summary: 'Changing INT to BIGINT requires a full table rewrite because the physical storage changes from 4 bytes to 8 bytes per row. On large tables this can take hours and holds an exclusive lock.',
    risk: 'high',
    downtimeRequired: true,
    steps: [
      {
        sql: 'ALTER TABLE my_table ALTER COLUMN id TYPE BIGINT;',
        description: 'Direct ALTER — rewrites the entire table. Simple but takes an exclusive lock for the duration.',
        lockLevel: 'exclusive',
        rewritesTable: true,
        estimatedTime: '~1 min per 10M rows (depends on table width, I/O)',
        warning: 'Blocks ALL reads and writes until complete. Do NOT run on production tables > 1M rows without a plan.',
      },
    ],
    zeroDowntimeAlternative: [
      {
        sql: `-- Step 1: Add new BIGINT column
ALTER TABLE my_table ADD COLUMN id_new BIGINT;`,
        description: 'Add the new column (instant, metadata-only)',
        lockLevel: 'exclusive',
        rewritesTable: false,
        estimatedTime: 'Instant (< 1ms)',
      },
      {
        sql: `-- Step 2: Backfill in batches
UPDATE my_table SET id_new = id WHERE id BETWEEN $1 AND $2;
-- Run in batches of 10,000-100,000 with short sleeps between`,
        description: 'Backfill in small batches to avoid long-running transactions',
        lockLevel: 'share',
        rewritesTable: false,
        estimatedTime: 'Minutes to hours depending on table size',
      },
      {
        sql: `-- Step 3: Add NOT NULL constraint (PG12+: validated separately)
ALTER TABLE my_table ADD CONSTRAINT id_new_not_null
  CHECK (id_new IS NOT NULL) NOT VALID;
ALTER TABLE my_table VALIDATE CONSTRAINT id_new_not_null;`,
        description: 'Add NOT NULL via CHECK constraint. NOT VALID takes no lock; VALIDATE only needs SHARE UPDATE EXCLUSIVE lock.',
        lockLevel: 'share',
        rewritesTable: false,
        estimatedTime: 'Seconds (validation scans table but doesn\'t lock writes)',
      },
      {
        sql: `-- Step 4: Swap columns in a transaction
BEGIN;
ALTER TABLE my_table DROP CONSTRAINT id_new_not_null;
ALTER TABLE my_table ALTER COLUMN id_new SET NOT NULL;
ALTER TABLE my_table DROP COLUMN id;
ALTER TABLE my_table RENAME COLUMN id_new TO id;
COMMIT;`,
        description: 'Swap columns. Brief exclusive lock. Drop old column is instant (marks as invisible).',
        lockLevel: 'exclusive',
        rewritesTable: false,
        estimatedTime: '< 1 second',
        warning: 'You\'ll need to recreate indexes, foreign keys, and update sequences pointing to the old column.',
      },
    ],
    notes: [
      'All indexes on the column must be rebuilt after the type change.',
      'Foreign keys referencing this column must also be changed to BIGINT.',
      'If this is a primary key, consider the zero-downtime approach to avoid blocking.',
      'pg_repack can also do this online but requires the extension to be installed.',
      'On Aurora/RDS, consider using Blue/Green deployments for major type changes.',
    ],
    pgVersionNotes: {
      pg12: 'NOT VALID CHECK + VALIDATE is the safest approach for NOT NULL enforcement.',
      pg14: 'Improved performance for large table rewrites.',
    },
  },

  {
    id: 'smallint-to-integer',
    title: 'SMALLINT → INTEGER',
    from: 'smallint',
    to: 'integer',
    category: 'widen',
    tableRewrite: 'yes',
    lockLevel: 'exclusive',
    summary: 'Changes storage from 2 bytes to 4 bytes. Requires table rewrite. Same strategy as INT → BIGINT but less impactful since the size difference is smaller.',
    risk: 'medium',
    downtimeRequired: true,
    steps: [
      {
        sql: 'ALTER TABLE my_table ALTER COLUMN col TYPE INTEGER;',
        description: 'Direct ALTER — rewrites table.',
        lockLevel: 'exclusive',
        rewritesTable: true,
        estimatedTime: '~1 min per 10M rows',
      },
    ],
    zeroDowntimeAlternative: [
      {
        sql: `-- Same pattern as INT → BIGINT: add column, backfill, swap
ALTER TABLE my_table ADD COLUMN col_new INTEGER;
-- Backfill in batches, then swap`,
        description: 'Add-backfill-swap pattern',
        lockLevel: 'share',
        rewritesTable: false,
        estimatedTime: 'Depends on table size',
      },
    ],
    notes: [
      'Usually less urgent than INT→BIGINT since INTEGER has plenty of range.',
      'Consider if you actually need this — the only benefit is wider range.',
    ],
  },

  {
    id: 'varchar-to-text',
    title: 'VARCHAR(n) → TEXT',
    from: 'varchar',
    to: 'text',
    category: 'widen',
    tableRewrite: 'no',
    lockLevel: 'exclusive',
    summary: 'Removing the length constraint from VARCHAR converts it to TEXT. This is a metadata-only change — no table rewrite needed. The exclusive lock is brief (milliseconds).',
    risk: 'low',
    downtimeRequired: false,
    steps: [
      {
        sql: 'ALTER TABLE my_table ALTER COLUMN col TYPE TEXT;',
        description: 'Instant metadata change. No table rewrite. Brief exclusive lock to update catalog.',
        lockLevel: 'exclusive',
        rewritesTable: false,
        estimatedTime: 'Instant (< 10ms)',
      },
    ],
    notes: [
      'This is one of the safest ALTER TABLE operations.',
      'VARCHAR and TEXT are physically identical in PostgreSQL — only the constraint differs.',
      'The brief exclusive lock is needed to update pg_attribute but no data is touched.',
      'Application code should be updated to handle longer strings if previously relying on DB enforcement.',
    ],
  },

  {
    id: 'varchar-increase-length',
    title: 'VARCHAR(n) → VARCHAR(m) where m > n',
    from: 'varchar',
    to: 'varchar',
    category: 'widen',
    tableRewrite: 'no',
    lockLevel: 'exclusive',
    summary: 'Increasing VARCHAR length is a metadata-only change. No table rewrite. Instant.',
    risk: 'low',
    downtimeRequired: false,
    steps: [
      {
        sql: 'ALTER TABLE my_table ALTER COLUMN col TYPE VARCHAR(500);',
        description: 'Instant metadata change. No rewrite.',
        lockLevel: 'exclusive',
        rewritesTable: false,
        estimatedTime: 'Instant (< 10ms)',
      },
    ],
    notes: [
      'Increasing VARCHAR length never rewrites the table.',
      'Decreasing VARCHAR length WILL fail if existing data exceeds new length.',
      'This is why TEXT + CHECK constraint is often preferred — modifying a CHECK is easier.',
    ],
  },

  {
    id: 'timestamp-to-timestamptz',
    title: 'TIMESTAMP → TIMESTAMPTZ',
    from: 'timestamp',
    to: 'timestamptz',
    category: 'change',
    tableRewrite: 'no',
    lockLevel: 'exclusive',
    summary: 'Same physical storage (8 bytes, same alignment). PostgreSQL recognizes this is a binary-compatible conversion, so NO table rewrite occurs. Existing values are assumed to be in UTC.',
    risk: 'medium',
    downtimeRequired: false,
    steps: [
      {
        sql: `-- Set timezone first so existing values are interpreted correctly
SET timezone = 'UTC';
ALTER TABLE my_table ALTER COLUMN created_at TYPE TIMESTAMPTZ;`,
        description: 'No table rewrite! The session timezone determines how existing values are interpreted during the metadata change.',
        lockLevel: 'exclusive',
        rewritesTable: false,
        estimatedTime: 'Instant (< 10ms)',
        warning: 'Existing values will be ASSUMED to be in whatever timezone your session is set to. If data was stored in different timezones, you may need a data migration.',
      },
    ],
    notes: [
      'This is instant because TIMESTAMP and TIMESTAMPTZ have the same physical representation (int64 microseconds).',
      'The danger is semantic: existing TIMESTAMP values have no timezone info. PG assumes your session timezone.',
      'If your app always stored UTC values in TIMESTAMP columns, SET timezone = \'UTC\' before ALTER and you\'re safe.',
      'If values were stored in mixed timezones (app bug), you need a data migration first.',
      'Indexes do NOT need rebuilding.',
    ],
    pgVersionNotes: {
      pg12: 'Binary-compatible type changes are metadata-only (no rewrite) since PG 9.2+.',
    },
  },

  {
    id: 'json-to-jsonb',
    title: 'JSON → JSONB',
    from: 'json',
    to: 'jsonb',
    category: 'change',
    tableRewrite: 'yes',
    lockLevel: 'exclusive',
    summary: 'Requires table rewrite — every JSON value must be parsed and stored in binary format. Worth it for query performance, but plan for downtime on large tables.',
    risk: 'high',
    downtimeRequired: true,
    steps: [
      {
        sql: 'ALTER TABLE my_table ALTER COLUMN data TYPE JSONB USING data::JSONB;',
        description: 'Rewrites entire table, parsing each JSON value to binary.',
        lockLevel: 'exclusive',
        rewritesTable: true,
        estimatedTime: '~2-5 min per 10M rows (depends on JSON sizes)',
        warning: 'Fails if ANY row contains invalid JSON. Validate first: SELECT id FROM my_table WHERE data::jsonb IS NULL;',
      },
    ],
    zeroDowntimeAlternative: [
      {
        sql: `-- Add JSONB column, backfill, swap
ALTER TABLE my_table ADD COLUMN data_new JSONB;
-- Backfill in batches:
UPDATE my_table SET data_new = data::jsonb WHERE id BETWEEN $1 AND $2;
-- After backfill: add trigger for new writes, then swap`,
        description: 'Add-backfill-swap pattern with trigger for concurrent writes',
        lockLevel: 'share',
        rewritesTable: false,
        estimatedTime: 'Hours for large tables',
      },
    ],
    notes: [
      'JSONB may use slightly MORE storage than JSON (binary overhead), but reads are dramatically faster.',
      'After migration, you can add GIN indexes: CREATE INDEX ON my_table USING GIN(data_new);',
      'Key ordering and whitespace will NOT be preserved (JSONB normalizes).',
      'If you have duplicate keys in JSON objects, only the last value is kept in JSONB.',
      'Validate all rows parse correctly before starting.',
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // CONSTRAINT CHANGES
  // ═══════════════════════════════════════════════════════════════
  {
    id: 'add-not-null',
    title: 'Add NOT NULL constraint',
    from: 'nullable column',
    to: 'NOT NULL column',
    category: 'constraint',
    tableRewrite: 'no',
    lockLevel: 'exclusive',
    summary: 'Adding NOT NULL directly scans the entire table while holding an exclusive lock. On PG12+, use the NOT VALID + VALIDATE pattern to avoid long locks.',
    risk: 'medium',
    downtimeRequired: false,
    steps: [
      {
        sql: `-- PG12+ recommended approach (minimal locking):

-- Step 1: Add CHECK NOT VALID (instant, brief exclusive lock)
ALTER TABLE my_table ADD CONSTRAINT col_not_null
  CHECK (col IS NOT NULL) NOT VALID;

-- Step 2: Validate (scans table but only needs SHARE UPDATE EXCLUSIVE lock)
ALTER TABLE my_table VALIDATE CONSTRAINT col_not_null;

-- Step 3: Convert to real NOT NULL (instant with valid CHECK in place)
ALTER TABLE my_table ALTER COLUMN col SET NOT NULL;

-- Step 4: Drop redundant CHECK
ALTER TABLE my_table DROP CONSTRAINT col_not_null;`,
        description: 'Safe 4-step approach. Only the final SET NOT NULL takes an exclusive lock, but it\'s instant because PG trusts the validated CHECK.',
        lockLevel: 'share',
        rewritesTable: false,
        estimatedTime: 'Validation time depends on table size; lock time < 10ms',
      },
    ],
    notes: [
      'Direct ALTER TABLE ... SET NOT NULL scans the whole table under exclusive lock. Avoid on large tables.',
      'PG12+ recognizes that a validated CHECK (col IS NOT NULL) satisfies NOT NULL, making SET NOT NULL instant.',
      'Make sure no NULLs exist before validating, or the VALIDATE step will fail.',
      'Consider backfilling NULLs first: UPDATE my_table SET col = default_value WHERE col IS NULL;',
    ],
    pgVersionNotes: {
      pg12: 'SET NOT NULL becomes instant if a validated CHECK constraint already proves no NULLs exist.',
      pg11: 'Must scan entire table under exclusive lock. Use trigger-based approach for zero downtime.',
    },
  },

  {
    id: 'add-column-with-default',
    title: 'Add column with DEFAULT',
    from: 'table without column',
    to: 'table with new column',
    category: 'add-column',
    tableRewrite: 'no',
    lockLevel: 'exclusive',
    minPgVersion: 11,
    summary: 'Since PG11, adding a column with a non-volatile DEFAULT is instant (metadata-only). The default value is stored in pg_attribute and applied on read. No table rewrite.',
    risk: 'low',
    downtimeRequired: false,
    steps: [
      {
        sql: `-- PG11+: Instant (no table rewrite)
ALTER TABLE my_table ADD COLUMN status SMALLINT NOT NULL DEFAULT 0;`,
        description: 'Instant metadata change. New rows get the default. Existing rows return the default on read without physical storage.',
        lockLevel: 'exclusive',
        rewritesTable: false,
        estimatedTime: 'Instant (< 10ms)',
      },
    ],
    notes: [
      'Before PG11, this rewrote the entire table! A major improvement.',
      'The DEFAULT must be non-volatile. NOW() is STABLE, so DEFAULT NOW() is instant too — only volatile defaults like clock_timestamp() or random() force a rewrite.',
      'The brief exclusive lock is just for catalog update — usually < 10ms.',
      'Existing rows are NOT physically updated — the default is materialized on first UPDATE of each row.',
      'Works with NOT NULL too: ADD COLUMN ... NOT NULL DEFAULT value is instant.',
    ],
    pgVersionNotes: {
      pg11: 'Made ADD COLUMN with constant DEFAULT instant (no rewrite). Game-changer for large tables.',
      pg10: 'Still rewrites entire table. Avoid on large production tables.',
    },
  },

  {
    id: 'text-to-enum',
    title: 'TEXT → ENUM',
    from: 'text',
    to: 'enum',
    category: 'change',
    tableRewrite: 'yes',
    lockLevel: 'exclusive',
    summary: 'Requires table rewrite to convert stored text to enum OIDs. Consider if CHECK constraint on TEXT would be simpler.',
    risk: 'high',
    downtimeRequired: true,
    steps: [
      {
        sql: `-- Create the enum type
CREATE TYPE order_status AS ENUM ('pending', 'processing', 'shipped');

-- Convert column (rewrites table)
ALTER TABLE orders ALTER COLUMN status TYPE order_status
  USING status::order_status;`,
        description: 'Creates enum and converts. Rewrites table. Fails if any value doesn\'t match enum labels.',
        lockLevel: 'exclusive',
        rewritesTable: true,
        estimatedTime: '~1 min per 10M rows',
        warning: 'Validate ALL existing values match enum labels first: SELECT DISTINCT status FROM orders;',
      },
    ],
    notes: [
      'Consider whether you really need ENUM vs TEXT + CHECK constraint.',
      'ENUM saves storage (4 bytes vs variable text) but you can never remove values.',
      'Adding new enum values is instant (PG12+): ALTER TYPE ... ADD VALUE.',
      'TEXT + CHECK is easier to modify: ALTER TABLE ... DROP CONSTRAINT, ADD CONSTRAINT.',
    ],
  },

  {
    id: 'serial-to-identity',
    title: 'SERIAL → IDENTITY',
    from: 'serial',
    to: 'identity',
    category: 'change',
    tableRewrite: 'no',
    lockLevel: 'exclusive',
    summary: 'Converting SERIAL to IDENTITY is a metadata change but requires multiple steps. No data changes, no table rewrite.',
    risk: 'low',
    downtimeRequired: false,
    steps: [
      {
        sql: `-- Step 1: Remove the default (which points to the sequence)
ALTER TABLE my_table ALTER COLUMN id DROP DEFAULT;

-- Step 2: Drop ownership link
ALTER SEQUENCE my_table_id_seq OWNED BY NONE;

-- Step 3: Convert to identity (sets up new sequence internally)
ALTER TABLE my_table ALTER COLUMN id
  ADD GENERATED ALWAYS AS IDENTITY;

-- Step 4: Set sequence to current max
SELECT setval(pg_get_serial_sequence('my_table', 'id'),
  (SELECT MAX(id) FROM my_table));

-- Step 5: Drop old sequence
DROP SEQUENCE my_table_id_seq;`,
        description: 'Multiple steps but all metadata-only. No table rewrite.',
        lockLevel: 'exclusive',
        rewritesTable: false,
        estimatedTime: '< 1 second total',
      },
    ],
    notes: [
      'IDENTITY is the SQL standard approach (PG10+). SERIAL is legacy.',
      'GENERATED ALWAYS prevents manual ID inserts (safer). Use GENERATED BY DEFAULT if you need manual inserts.',
      'The sequence value must be set correctly or you\'ll get duplicate key errors.',
      'Test in staging first — sequence ownership can be tricky.',
    ],
  },

  {
    id: 'add-uuid-primary-key',
    title: 'Add UUID primary key to existing table',
    from: 'integer PK',
    to: 'uuid PK',
    category: 'change',
    tableRewrite: 'no',
    lockLevel: 'exclusive',
    summary: 'Adding a UUID column alongside an existing PK, backfilling, and swapping. Complex multi-step process but achievable with zero downtime.',
    risk: 'high',
    downtimeRequired: false,
    steps: [
      {
        sql: `-- Step 1: Add UUID column (instant)
ALTER TABLE my_table ADD COLUMN uuid_id UUID DEFAULT gen_random_uuid();

-- Step 2: Backfill existing rows in batches
UPDATE my_table SET uuid_id = gen_random_uuid()
  WHERE uuid_id IS NULL AND id BETWEEN $1 AND $2;

-- Step 3: Add unique constraint
CREATE UNIQUE INDEX CONCURRENTLY idx_my_table_uuid ON my_table(uuid_id);

-- Step 4: NOT NULL constraint
ALTER TABLE my_table ADD CONSTRAINT uuid_not_null
  CHECK (uuid_id IS NOT NULL) NOT VALID;
ALTER TABLE my_table VALIDATE CONSTRAINT uuid_not_null;
ALTER TABLE my_table ALTER COLUMN uuid_id SET NOT NULL;
ALTER TABLE my_table DROP CONSTRAINT uuid_not_null;

-- Step 5: Application migration — start using uuid_id for lookups

-- Step 6: When ready, swap primary key (brief exclusive lock)
ALTER TABLE my_table DROP CONSTRAINT my_table_pkey;
ALTER TABLE my_table ADD PRIMARY KEY USING INDEX idx_my_table_uuid;`,
        description: 'Multi-step migration. Each step is safe individually. Total lock time < 100ms.',
        lockLevel: 'share',
        rewritesTable: false,
        estimatedTime: 'Backfill: hours for large tables. Lock time: milliseconds.',
        warning: 'Foreign keys referencing the old PK must be migrated separately. Plan this carefully.',
      },
    ],
    notes: [
      'Consider UUIDv7 (PG18+) for time-sortable UUIDs with better index locality.',
      'Foreign key migrations on referencing tables add complexity — handle each one.',
      'Keep the old integer column during transition for backward compatibility.',
      'CREATE INDEX CONCURRENTLY does not lock writes but takes longer.',
    ],
  },

  {
    id: 'numeric-precision-change',
    title: 'Change NUMERIC precision/scale',
    from: 'numeric',
    to: 'numeric',
    category: 'change',
    tableRewrite: 'depends',
    lockLevel: 'exclusive',
    summary: 'Increasing precision is always safe (metadata only in PG 9.2+). Decreasing precision or changing scale requires a table rewrite and may fail if data exceeds new bounds.',
    risk: 'low',
    downtimeRequired: false,
    steps: [
      {
        sql: `-- Increasing precision (instant, no rewrite)
ALTER TABLE my_table ALTER COLUMN amount TYPE NUMERIC(20, 2);

-- Decreasing precision (rewrites table, may fail)
ALTER TABLE my_table ALTER COLUMN amount TYPE NUMERIC(10, 2);`,
        description: 'Widening is instant. Narrowing rewrites and validates all values fit.',
        lockLevel: 'exclusive',
        rewritesTable: false,
        estimatedTime: 'Instant if widening; minutes per 10M rows if narrowing',
      },
    ],
    notes: [
      'Increasing precision never rewrites the table (PG 9.2+).',
      'Decreasing fails if any value exceeds new bounds.',
      'NUMERIC without precision → NUMERIC(p,s) is a narrowing operation (adds constraint).',
    ],
  },
];

export function findMigration(from: string, to: string): MigrationGuide | undefined {
  const fromNorm = from.toLowerCase().replace(/\(.*\)/, '').trim();
  const toNorm = to.toLowerCase().replace(/\(.*\)/, '').trim();
  return migrations.find(m =>
    m.from.toLowerCase().includes(fromNorm) && m.to.toLowerCase().includes(toNorm)
  );
}

export function getMigrationsByCategory(category: MigrationGuide['category']): MigrationGuide[] {
  return migrations.filter(m => m.category === category);
}
