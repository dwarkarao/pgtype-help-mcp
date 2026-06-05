export interface StorageAtScale {
  rows: string;
  size: string;
  bytes: number;
}

export interface TypeConversion {
  to: string;
  safety: 'safe' | 'lossy' | 'explicit';
  note: string;
}

export interface PgType {
  name: string;
  slug: string;
  category: string;
  bytes: number | 'variable';
  alignment: 1 | 2 | 4 | 8;
  isVariable: boolean;
  range?: string;
  aliases: string[];
  description: string;
  whenToUse: string[];
  commonMistakes: string[];
  examples: string;
  conversions: TypeConversion[];
  storageAtScale: StorageAtScale[];
  docsUrl: string;
  pgVersionNotes?: Record<string, string>;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  icon: string;
  types: string[];
}

export const categories: Category[] = [
  {
    id: 'numeric',
    name: 'Numeric',
    description: 'Integer and floating-point numbers',
    icon: '#',
    types: ['smallint', 'integer', 'bigint', 'numeric', 'real', 'double-precision', 'smallserial', 'serial', 'bigserial', 'money'],
  },
  {
    id: 'text',
    name: 'Text & Character',
    description: 'Character strings and text',
    icon: 'A',
    types: ['char', 'varchar', 'text', 'name'],
  },
  {
    id: 'datetime',
    name: 'Date & Time',
    description: 'Dates, times, timestamps, and intervals',
    icon: '\u{1F552}',
    types: ['date', 'time', 'timetz', 'timestamp', 'timestamptz', 'interval'],
  },
  {
    id: 'boolean',
    name: 'Boolean',
    description: 'True/false values',
    icon: '✓',
    types: ['boolean'],
  },
  {
    id: 'json',
    name: 'JSON',
    description: 'JSON data storage',
    icon: '{}',
    types: ['json', 'jsonb'],
  },
  {
    id: 'binary',
    name: 'Binary',
    description: 'Binary byte strings',
    icon: '01',
    types: ['bytea'],
  },
  {
    id: 'network',
    name: 'Network',
    description: 'IP addresses and MAC addresses',
    icon: '\u{1F310}',
    types: ['inet', 'cidr', 'macaddr', 'macaddr8'],
  },
  {
    id: 'uuid',
    name: 'UUID',
    description: 'Universally unique identifiers',
    icon: '*',
    types: ['uuid'],
  },
  {
    id: 'geometric',
    name: 'Geometric',
    description: 'Points, lines, boxes, paths, polygons, circles',
    icon: '△',
    types: ['point', 'line', 'lseg', 'box', 'path', 'polygon', 'circle'],
  },
  {
    id: 'search',
    name: 'Full-Text Search',
    description: 'Text search vectors and queries',
    icon: '\u{1F50D}',
    types: ['tsvector', 'tsquery'],
  },
  {
    id: 'range',
    name: 'Range',
    description: 'Range types for continuous values',
    icon: '↔',
    types: ['int4range', 'int8range', 'numrange', 'tsrange', 'tstzrange', 'daterange'],
  },
  {
    id: 'bit',
    name: 'Bit String',
    description: 'Fixed and variable-length bit strings',
    icon: '10',
    types: ['bit', 'varbit'],
  },
  {
    id: 'other',
    name: 'Other',
    description: 'XML, arrays, composite, enums, and other types',
    icon: '…',
    types: ['xml', 'pg-lsn', 'enum', 'oid'],
  },
];

export const types: Record<string, PgType> = {
  // ═══════════════════════════════════════════════════════════════
  // NUMERIC TYPES
  // ═══════════════════════════════════════════════════════════════

  smallint: {
    name: 'SMALLINT',
    slug: 'smallint',
    category: 'numeric',
    bytes: 2,
    alignment: 2,
    isVariable: false,
    range: '-32,768 to 32,767',
    aliases: ['INT2'],
    description: 'Small-range integer. Uses 2 bytes of storage. Best for columns where you know the values will never exceed 32,767.',
    whenToUse: [
      'Status codes, flags, or small enumerations (e.g., order_status, priority_level)',
      'Quantities that are guaranteed to be small (age, number of children)',
      'When storage efficiency matters and you have millions of rows with small values',
      'Port numbers (0-65535 unsigned won\'t fit, but most application ports work)',
    ],
    commonMistakes: [
      'Using SMALLINT for IDs — you\'ll hit 32,767 fast. Use INTEGER or BIGINT instead.',
      'Storing year values — tempting, but INTEGER avoids future overflow worries and costs only 2 extra bytes per row.',
      'Assuming it behaves like unsigned — PostgreSQL SMALLINT is always signed.',
      'Using it for "space savings" on tables with < 1M rows — the savings are negligible.',
    ],
    examples: `-- Good: status codes
CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  status SMALLINT NOT NULL DEFAULT 0,
  priority SMALLINT NOT NULL DEFAULT 1
);

-- Checking overflow
SELECT 32767::smallint + 1; -- ERROR: smallint out of range`,
    conversions: [
      { to: 'INTEGER', safety: 'safe', note: 'Always safe, no data loss' },
      { to: 'BIGINT', safety: 'safe', note: 'Always safe, no data loss' },
      { to: 'NUMERIC', safety: 'safe', note: 'Always safe' },
      { to: 'REAL', safety: 'safe', note: 'All SMALLINT values fit in REAL' },
    ],
    storageAtScale: [
      { rows: '1M', size: '2 MB', bytes: 2_000_000 },
      { rows: '10M', size: '20 MB', bytes: 20_000_000 },
      { rows: '100M', size: '200 MB', bytes: 200_000_000 },
      { rows: '1B', size: '2 GB', bytes: 2_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-numeric.html',
    pgVersionNotes: {
      pg16: 'Non-decimal integer literals (0x, 0o, 0b) and underscores in numeric constants added',
    },
  },

  integer: {
    name: 'INTEGER',
    slug: 'integer',
    category: 'numeric',
    bytes: 4,
    alignment: 4,
    isVariable: false,
    range: '-2,147,483,648 to 2,147,483,647',
    aliases: ['INT', 'INT4'],
    description: 'The workhorse integer type. 4 bytes, covers most use cases. This should be your default choice for integers unless you have a specific reason to use something else.',
    whenToUse: [
      'Primary keys for tables that will have fewer than ~2 billion rows',
      'Foreign keys referencing INTEGER primary keys',
      'Counters, quantities, scores, ratings',
      'Any whole number where SMALLINT is too small but BIGINT is overkill',
    ],
    commonMistakes: [
      'Using INTEGER for primary keys on high-volume tables (social media posts, events, IoT) — BIGINT is safer.',
      'Not considering that sequences can consume IDs faster than row count implies (failed inserts, deletions, gaps).',
      'Storing monetary amounts as INTEGER cents without documenting the convention.',
      'Using INTEGER for Unix timestamps — works until 2038. Use TIMESTAMPTZ instead.',
    ],
    examples: `-- Default choice for most IDs and counters
CREATE TABLE products (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stock_count INTEGER NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0
);

-- Arithmetic
SELECT 2147483647::integer + 1; -- ERROR: integer out of range`,
    conversions: [
      { to: 'BIGINT', safety: 'safe', note: 'Always safe, no data loss' },
      { to: 'SMALLINT', safety: 'lossy', note: 'Fails if value > 32,767 or < -32,768' },
      { to: 'NUMERIC', safety: 'safe', note: 'Always safe' },
      { to: 'REAL', safety: 'lossy', note: 'Loses precision for values > 16,777,216' },
      { to: 'DOUBLE PRECISION', safety: 'safe', note: 'All INTEGER values fit exactly' },
    ],
    storageAtScale: [
      { rows: '1M', size: '4 MB', bytes: 4_000_000 },
      { rows: '10M', size: '40 MB', bytes: 40_000_000 },
      { rows: '100M', size: '400 MB', bytes: 400_000_000 },
      { rows: '1B', size: '4 GB', bytes: 4_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-numeric.html',
    pgVersionNotes: {
      pg16: 'Non-decimal integer literals (0x, 0o, 0b) and underscores in numeric constants added',
    },
  },

  bigint: {
    name: 'BIGINT',
    slug: 'bigint',
    category: 'numeric',
    bytes: 8,
    alignment: 8,
    isVariable: false,
    range: '-9,223,372,036,854,775,808 to 9,223,372,036,854,775,807',
    aliases: ['INT8'],
    description: 'Large-range integer. 8 bytes. Use for IDs on high-volume tables, external system IDs (Twitter/Snowflake IDs), or any value that might exceed 2 billion.',
    whenToUse: [
      'Primary keys on high-insert tables (> 100 inserts/sec sustained)',
      'External IDs from other systems (Snowflake IDs, Twitter IDs, etc.)',
      'Row counts or byte counts that can exceed 2 billion',
      'Financial calculations in smallest units (e.g., cents) for very large amounts',
      'When in doubt between INTEGER and BIGINT for a new system',
    ],
    commonMistakes: [
      'Using BIGINT everywhere "just in case" — the 8-byte alignment causes more padding waste in row layout.',
      'Exposing raw BIGINT IDs in URLs without considering that they leak creation order.',
      'Assuming JavaScript can handle BIGINT — Number.MAX_SAFE_INTEGER is only 2^53. Use strings in JSON APIs.',
      'Forgetting that BIGINT foreign keys must reference BIGINT primary keys.',
    ],
    examples: `-- High-volume table
CREATE TABLE events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Large values
SELECT 9223372036854775807::bigint; -- max value
SELECT pg_size_pretty(pg_total_relation_size('events'));`,
    conversions: [
      { to: 'INTEGER', safety: 'lossy', note: 'Fails if value outside INTEGER range' },
      { to: 'SMALLINT', safety: 'lossy', note: 'Fails if value outside SMALLINT range' },
      { to: 'NUMERIC', safety: 'safe', note: 'Always safe' },
      { to: 'DOUBLE PRECISION', safety: 'lossy', note: 'Loses precision for values > 2^53' },
    ],
    storageAtScale: [
      { rows: '1M', size: '8 MB', bytes: 8_000_000 },
      { rows: '10M', size: '80 MB', bytes: 80_000_000 },
      { rows: '100M', size: '800 MB', bytes: 800_000_000 },
      { rows: '1B', size: '8 GB', bytes: 8_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-numeric.html',
    pgVersionNotes: {
      pg16: 'Non-decimal integer literals (0x, 0o, 0b) and underscores in numeric constants added',
    },
  },

  numeric: {
    name: 'NUMERIC',
    slug: 'numeric',
    category: 'numeric',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'Up to 131,072 digits before decimal, 16,383 after',
    aliases: ['DECIMAL'],
    description: 'Exact arbitrary-precision number. Variable storage (roughly 2 bytes per 4 decimal digits + overhead). Use when exact decimal arithmetic is required — typically financial calculations.',
    whenToUse: [
      'Money and financial calculations where rounding errors are unacceptable',
      'Scientific measurements requiring exact decimal representation',
      'When you need more than 15 significant digits of precision',
      'Storing values from external systems that guarantee decimal precision',
    ],
    commonMistakes: [
      'Using NUMERIC for all numbers — it is significantly slower than INTEGER or DOUBLE PRECISION for arithmetic.',
      'Not specifying precision/scale: NUMERIC without parameters allows any size but prevents DB-level validation.',
      'Using NUMERIC(19,2) for money when INTEGER cents would be faster and use less space.',
      'Mixing NUMERIC with REAL/DOUBLE PRECISION in expressions — the float contaminates precision.',
    ],
    examples: `-- Financial amounts
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  amount NUMERIC(15, 2) NOT NULL,
  tax_rate NUMERIC(5, 4) NOT NULL
);

-- Exact arithmetic (no floating-point surprise)
SELECT 0.1::numeric + 0.2::numeric = 0.3::numeric; -- true!
SELECT 0.1::float8 + 0.2::float8 = 0.3::float8;   -- false!

-- Storage varies with precision
SELECT pg_column_size(1234.56::numeric);    -- 10 bytes
SELECT pg_column_size(1234.56::float8);     -- 8 bytes (always)`,
    conversions: [
      { to: 'INTEGER', safety: 'lossy', note: 'Truncates decimal portion, may overflow' },
      { to: 'BIGINT', safety: 'lossy', note: 'Truncates decimal portion, may overflow' },
      { to: 'REAL', safety: 'lossy', note: 'Loses precision beyond 6-7 significant digits' },
      { to: 'DOUBLE PRECISION', safety: 'lossy', note: 'Loses precision beyond 15 significant digits' },
      { to: 'MONEY', safety: 'safe', note: 'Safe if within money range' },
    ],
    storageAtScale: [
      { rows: '1M', size: '~10-14 MB', bytes: 12_000_000 },
      { rows: '10M', size: '~100-140 MB', bytes: 120_000_000 },
      { rows: '100M', size: '~1-1.4 GB', bytes: 1_200_000_000 },
      { rows: '1B', size: '~10-14 GB', bytes: 12_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-numeric.html',
    pgVersionNotes: {
      pg14: 'Infinity and -Infinity values added for NUMERIC type',
      pg15: 'Negative scale support: NUMERIC(1000, -2) rounds to nearest 100',
      pg16: 'Underscores allowed in numeric constants (1_000_000.00)',
    },
  },

  real: {
    name: 'REAL',
    slug: 'real',
    category: 'numeric',
    bytes: 4,
    alignment: 4,
    isVariable: false,
    range: '6 decimal digits precision, ~1E-37 to ~1E+37',
    aliases: ['FLOAT4'],
    description: 'Single-precision IEEE 754 floating point. 4 bytes, ~6-7 significant digits. Rarely the right choice — DOUBLE PRECISION is usually better unless storage is critical.',
    whenToUse: [
      'Scientific data where 6-digit precision is sufficient (sensor readings, temperatures)',
      'Machine learning feature vectors where compactness matters more than precision',
      'Geospatial approximate calculations (non-critical distance estimates)',
      'When you have billions of rows and the 4-byte savings over DOUBLE PRECISION matters',
    ],
    commonMistakes: [
      'Using REAL for money — floating-point errors accumulate. Use NUMERIC.',
      'Comparing REAL values with = operator — use a tolerance range instead.',
      'Assuming 1.1::real stores exactly 1.1 — it doesn\'t.',
      'Choosing REAL over DOUBLE PRECISION for minor storage savings when precision matters.',
    ],
    examples: `-- Sensor data where approximate is fine
CREATE TABLE temperature_readings (
  sensor_id INTEGER,
  celsius REAL NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL
);

-- Precision demonstration
SELECT 1.1::real::text;           -- '1.1' (display rounds)
SELECT 1.1::real = 1.1::float8;  -- false (different binary representations)`,
    conversions: [
      { to: 'DOUBLE PRECISION', safety: 'safe', note: 'Always safe, extends precision' },
      { to: 'NUMERIC', safety: 'safe', note: 'Safe but may show unexpected decimals' },
      { to: 'INTEGER', safety: 'lossy', note: 'Truncates decimal, may overflow' },
    ],
    storageAtScale: [
      { rows: '1M', size: '4 MB', bytes: 4_000_000 },
      { rows: '10M', size: '40 MB', bytes: 40_000_000 },
      { rows: '100M', size: '400 MB', bytes: 400_000_000 },
      { rows: '1B', size: '4 GB', bytes: 4_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-numeric.html',
    pgVersionNotes: {
      pg14: 'extra_float_digits defaults to 1 (shortest-precise output) instead of 0',
    },
  },

  'double-precision': {
    name: 'DOUBLE PRECISION',
    slug: 'double-precision',
    category: 'numeric',
    bytes: 8,
    alignment: 8,
    isVariable: false,
    range: '15 decimal digits precision, ~1E-307 to ~1E+308',
    aliases: ['FLOAT8', 'FLOAT'],
    description: 'Double-precision IEEE 754 floating point. 8 bytes, ~15 significant digits. The default floating-point type. Good for scientific calculations where exact decimal representation isn\'t needed.',
    whenToUse: [
      'Scientific and engineering calculations (physics simulations, signal processing)',
      'Statistical computations (averages, standard deviations)',
      'Geospatial coordinates (latitude/longitude)',
      'Any calculation where ~15 digits of precision is sufficient and speed matters',
    ],
    commonMistakes: [
      'Using for money or financial calculations — use NUMERIC instead.',
      'Expecting 0.1 + 0.2 = 0.3 — it doesn\'t in floating point.',
      'Using = for comparison — use abs(a - b) < epsilon pattern.',
      'Storing integers > 2^53 as DOUBLE PRECISION — they lose precision.',
    ],
    examples: `-- Scientific calculations
CREATE TABLE measurements (
  id INTEGER PRIMARY KEY,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  elevation_m DOUBLE PRECISION
);

-- The classic floating-point gotcha
SELECT 0.1::float8 + 0.2::float8;  -- 0.30000000000000004
SELECT 0.1::float8 + 0.2::float8 = 0.3::float8;  -- false`,
    conversions: [
      { to: 'REAL', safety: 'lossy', note: 'Loses precision (15 digits → 6 digits)' },
      { to: 'NUMERIC', safety: 'safe', note: 'Safe but may show unexpected decimals from binary representation' },
      { to: 'INTEGER', safety: 'lossy', note: 'Truncates decimal, may overflow' },
      { to: 'BIGINT', safety: 'lossy', note: 'Truncates decimal, loses precision for large values' },
    ],
    storageAtScale: [
      { rows: '1M', size: '8 MB', bytes: 8_000_000 },
      { rows: '10M', size: '80 MB', bytes: 80_000_000 },
      { rows: '100M', size: '800 MB', bytes: 800_000_000 },
      { rows: '1B', size: '8 GB', bytes: 8_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-numeric.html',
    pgVersionNotes: {
      pg14: 'extra_float_digits defaults to 1 (shortest-precise output) instead of 0',
    },
  },

  smallserial: {
    name: 'SMALLSERIAL',
    slug: 'smallserial',
    category: 'numeric',
    bytes: 2,
    alignment: 2,
    isVariable: false,
    range: '1 to 32,767',
    aliases: ['SERIAL2'],
    description: 'Auto-incrementing 2-byte integer. Syntactic sugar for SMALLINT + sequence. Prefer GENERATED ALWAYS AS IDENTITY in new code.',
    whenToUse: [
      'Legacy compatibility — if existing code expects SERIAL behavior',
      'Very small lookup tables that will never exceed 32,767 rows',
    ],
    commonMistakes: [
      'Using SMALLSERIAL for any table that might grow — 32,767 is surprisingly easy to hit.',
      'Not knowing that SERIAL creates a sequence object you must drop separately.',
      'Mixing SERIAL and IDENTITY in the same schema — pick one convention.',
      'Assuming the sequence has no gaps — failed transactions consume sequence values.',
    ],
    examples: `-- Legacy syntax (avoid in new code)
CREATE TABLE lookup (
  id SMALLSERIAL PRIMARY KEY,
  label TEXT NOT NULL
);

-- Modern equivalent (preferred)
CREATE TABLE lookup (
  id SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  label TEXT NOT NULL
);`,
    conversions: [
      { to: 'INTEGER', safety: 'safe', note: 'Always safe' },
      { to: 'BIGINT', safety: 'safe', note: 'Always safe' },
    ],
    storageAtScale: [
      { rows: '1M', size: '2 MB', bytes: 2_000_000 },
      { rows: '10M', size: '20 MB', bytes: 20_000_000 },
      { rows: '100M', size: '200 MB', bytes: 200_000_000 },
      { rows: '1B', size: '2 GB', bytes: 2_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-numeric.html',
    pgVersionNotes: {
      pg16: 'SERIAL remains supported but IDENTITY is strongly preferred since PG10',
    },
  },

  serial: {
    name: 'SERIAL',
    slug: 'serial',
    category: 'numeric',
    bytes: 4,
    alignment: 4,
    isVariable: false,
    range: '1 to 2,147,483,647',
    aliases: ['SERIAL4'],
    description: 'Auto-incrementing 4-byte integer. Creates an INTEGER column with a DEFAULT from a sequence. In PostgreSQL 10+, prefer GENERATED ALWAYS AS IDENTITY.',
    whenToUse: [
      'Legacy codebases that already use SERIAL convention',
      'Quick prototyping where you don\'t need IDENTITY semantics',
    ],
    commonMistakes: [
      'Using SERIAL in new projects — IDENTITY is the SQL standard and better integrated.',
      'Forgetting that SERIAL does NOT create a PRIMARY KEY — you must add that separately.',
      'Not realizing that dropping the column does NOT drop the sequence unless you use DROP TABLE.',
      'Assuming the owner of the sequence transfers with pg_dump correctly in all cases.',
    ],
    examples: `-- Legacy (still common in tutorials)
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL
);

-- Modern equivalent (preferred)
CREATE TABLE users (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username TEXT NOT NULL
);

-- SERIAL creates a sequence you can inspect
SELECT currval('users_id_seq');`,
    conversions: [
      { to: 'BIGINT', safety: 'safe', note: 'Always safe' },
      { to: 'SMALLINT', safety: 'lossy', note: 'Fails if value > 32,767' },
    ],
    storageAtScale: [
      { rows: '1M', size: '4 MB', bytes: 4_000_000 },
      { rows: '10M', size: '40 MB', bytes: 40_000_000 },
      { rows: '100M', size: '400 MB', bytes: 400_000_000 },
      { rows: '1B', size: '4 GB', bytes: 4_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-numeric.html',
    pgVersionNotes: {
      pg16: 'SERIAL remains supported but IDENTITY is strongly preferred since PG10',
    },
  },

  bigserial: {
    name: 'BIGSERIAL',
    slug: 'bigserial',
    category: 'numeric',
    bytes: 8,
    alignment: 8,
    isVariable: false,
    range: '1 to 9,223,372,036,854,775,807',
    aliases: ['SERIAL8'],
    description: 'Auto-incrementing 8-byte integer. Like SERIAL but uses BIGINT. Prefer BIGINT GENERATED ALWAYS AS IDENTITY in new code.',
    whenToUse: [
      'Legacy codebases that need auto-increment on high-volume tables',
      'When migrating away from SERIAL to BIGSERIAL due to INTEGER exhaustion',
    ],
    commonMistakes: [
      'Same pitfalls as SERIAL — prefer IDENTITY syntax in new code.',
      'Using BIGSERIAL on low-volume tables where INTEGER IDENTITY is plenty.',
    ],
    examples: `-- Legacy
CREATE TABLE events (
  id BIGSERIAL PRIMARY KEY,
  payload JSONB
);

-- Modern equivalent
CREATE TABLE events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  payload JSONB
);`,
    conversions: [
      { to: 'INTEGER', safety: 'lossy', note: 'Fails if value > 2 billion' },
      { to: 'NUMERIC', safety: 'safe', note: 'Always safe' },
    ],
    storageAtScale: [
      { rows: '1M', size: '8 MB', bytes: 8_000_000 },
      { rows: '10M', size: '80 MB', bytes: 80_000_000 },
      { rows: '100M', size: '800 MB', bytes: 800_000_000 },
      { rows: '1B', size: '8 GB', bytes: 8_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-numeric.html',
    pgVersionNotes: {
      pg16: 'SERIAL remains supported but IDENTITY is strongly preferred since PG10',
    },
  },

  money: {
    name: 'MONEY',
    slug: 'money',
    category: 'numeric',
    bytes: 8,
    alignment: 8,
    isVariable: false,
    range: '-92,233,720,368,547,758.08 to 92,233,720,368,547,758.07',
    aliases: [],
    description: 'Fixed-point currency amount with locale-dependent formatting. Generally AVOID — use NUMERIC or INTEGER (cents) instead. The MONEY type is locale-dependent and causes portability issues.',
    whenToUse: [
      'Almost never. Only if you need locale-aware currency display at the database layer.',
      'Legacy systems that already use MONEY consistently.',
    ],
    commonMistakes: [
      'Using MONEY at all in new applications — it is locale-dependent and non-portable.',
      'Changing lc_monetary after data is stored — values display differently but don\'t change.',
      'Dividing MONEY by MONEY — returns DOUBLE PRECISION, losing exact semantics.',
      'Mixing MONEY with NUMERIC in calculations without explicit casts.',
    ],
    examples: `-- Generally avoid MONEY. Use this instead:
CREATE TABLE invoices (
  amount_cents INTEGER NOT NULL,  -- Store as cents
  -- OR
  amount NUMERIC(15, 2) NOT NULL  -- Exact decimal
);

-- If you must use MONEY:
SET lc_monetary = 'en_US.UTF-8';
SELECT '12.34'::money;  -- $12.34
SET lc_monetary = 'de_DE.UTF-8';
SELECT '12.34'::money;  -- 12,34 €`,
    conversions: [
      { to: 'NUMERIC', safety: 'safe', note: 'Safe, recommended for calculations' },
      { to: 'INTEGER', safety: 'lossy', note: 'Loses decimal portion' },
    ],
    storageAtScale: [
      { rows: '1M', size: '8 MB', bytes: 8_000_000 },
      { rows: '10M', size: '80 MB', bytes: 80_000_000 },
      { rows: '100M', size: '800 MB', bytes: 800_000_000 },
      { rows: '1B', size: '8 GB', bytes: 8_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-money.html',
  },

  // ═══════════════════════════════════════════════════════════════
  // TEXT TYPES
  // ═══════════════════════════════════════════════════════════════

  char: {
    name: 'CHAR(n)',
    slug: 'char',
    category: 'text',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: '1 to 10,485,760 characters',
    aliases: ['CHARACTER(n)', 'BPCHAR'],
    description: 'Fixed-length, blank-padded character string. Pads with spaces to declared length. Almost never what you want — use VARCHAR or TEXT instead.',
    whenToUse: [
      'Fixed-length codes where padding is semantically meaningful (rare)',
      'ISO country codes (CHAR(2)), currency codes (CHAR(3))',
      'When interfacing with legacy systems that expect fixed-width fields',
    ],
    commonMistakes: [
      'Using CHAR(n) thinking it\'s faster than VARCHAR — it\'s not. It wastes space with padding.',
      'Not realizing trailing spaces are ignored in comparisons: \'abc\' = \'abc   \'::char(6) is TRUE.',
      'Using CHAR(1) for flags — use BOOLEAN or SMALLINT instead.',
      'Expecting CHAR to be faster for indexing — VARCHAR and TEXT index identically.',
    ],
    examples: `-- One of the few valid uses
CREATE TABLE countries (
  code CHAR(2) PRIMARY KEY,  -- 'US', 'NL', 'DE'
  name TEXT NOT NULL
);

-- Padding behavior
SELECT length('abc'::char(10));  -- 3 (length ignores padding)
SELECT octet_length('abc'::char(10));  -- 10 (but storage includes pads)
SELECT 'abc'::char(6) = 'abc';  -- true (trailing spaces ignored)`,
    conversions: [
      { to: 'VARCHAR', safety: 'safe', note: 'Safe, removes padding' },
      { to: 'TEXT', safety: 'safe', note: 'Safe, removes padding' },
    ],
    storageAtScale: [
      { rows: '1M', size: '~n MB + overhead', bytes: 5_000_000 },
      { rows: '10M', size: '~10n MB + overhead', bytes: 50_000_000 },
      { rows: '100M', size: '~100n MB + overhead', bytes: 500_000_000 },
      { rows: '1B', size: '~1000n MB + overhead', bytes: 5_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-character.html',
  },

  varchar: {
    name: 'VARCHAR(n)',
    slug: 'varchar',
    category: 'text',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: '1 to 10,485,760 characters',
    aliases: ['CHARACTER VARYING(n)'],
    description: 'Variable-length string with optional length limit. Internally identical to TEXT with a CHECK constraint. Use VARCHAR(n) when you need length enforcement; otherwise TEXT is simpler.',
    whenToUse: [
      'When you need database-enforced maximum length (email VARCHAR(254), username VARCHAR(30))',
      'API fields where you want to reject too-long inputs at the DB layer',
      'When compliance/contracts require maximum field lengths',
    ],
    commonMistakes: [
      'Using VARCHAR(255) out of habit from MySQL — PostgreSQL has no performance difference between VARCHAR(255) and TEXT.',
      'Setting arbitrary limits (VARCHAR(100)) that you\'ll need to ALTER later — painful on large tables.',
      'Thinking VARCHAR is faster than TEXT — they\'re physically identical in PostgreSQL.',
      'Using VARCHAR without (n) — it\'s valid but identical to TEXT, just more typing.',
    ],
    examples: `-- Good: enforced limits where they matter
CREATE TABLE users (
  email VARCHAR(254) NOT NULL,     -- RFC 5321 max
  username VARCHAR(30) NOT NULL,   -- UI constraint
  bio TEXT                         -- no limit needed
);

-- VARCHAR without (n) = TEXT
SELECT pg_column_size('hello'::varchar) = pg_column_size('hello'::text); -- true`,
    conversions: [
      { to: 'TEXT', safety: 'safe', note: 'Always safe, removes length constraint' },
      { to: 'CHAR(n)', safety: 'lossy', note: 'Pads with spaces, fails if string > n' },
      { to: 'INTEGER', safety: 'explicit', note: 'Only works if content is a valid number' },
    ],
    storageAtScale: [
      { rows: '1M', size: 'Depends on actual data length', bytes: 20_000_000 },
      { rows: '10M', size: 'Depends on actual data length', bytes: 200_000_000 },
      { rows: '100M', size: 'Depends on actual data length', bytes: 2_000_000_000 },
      { rows: '1B', size: 'Depends on actual data length', bytes: 20_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-character.html',
  },

  text: {
    name: 'TEXT',
    slug: 'text',
    category: 'text',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'Unlimited (up to 1 GB)',
    aliases: [],
    description: 'Variable-length string with no length limit. The preferred text type in PostgreSQL. Identical performance to VARCHAR. Gets TOASTed (compressed + stored out-of-line) when values exceed ~2KB.',
    whenToUse: [
      'Default choice for any text column where you don\'t need length enforcement',
      'Blog posts, comments, descriptions, JSON strings, log messages',
      'When you want flexibility without worrying about ALTER TABLE for length changes',
      'Any column that might eventually hold longer content than you initially expect',
    ],
    commonMistakes: [
      'Thinking TEXT is "slower" or "less efficient" than VARCHAR — it\'s identical.',
      'Storing very large documents (> 100MB) in TEXT — consider file storage + path reference.',
      'Not adding a CHECK constraint when you need a soft limit but don\'t want hard ALTER TABLE issues.',
      'Indexing the full TEXT column when you should use a prefix or full-text search.',
    ],
    examples: `-- Default text choice
CREATE TABLE posts (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  metadata TEXT  -- nullable, no length worry
);

-- TOAST behavior (automatic for > ~2KB)
SELECT pg_column_size(repeat('x', 100));   -- ~104 bytes (inline)
SELECT pg_column_size(repeat('x', 10000)); -- ~smaller than 10000 (compressed)`,
    conversions: [
      { to: 'VARCHAR(n)', safety: 'lossy', note: 'Fails if string exceeds n characters' },
      { to: 'INTEGER', safety: 'explicit', note: 'Only works if content is a valid number' },
      { to: 'JSONB', safety: 'explicit', note: 'Only works if content is valid JSON' },
      { to: 'UUID', safety: 'explicit', note: 'Only works if content is valid UUID format' },
    ],
    storageAtScale: [
      { rows: '1M', size: 'Depends on content (avg 50 bytes = 50 MB)', bytes: 50_000_000 },
      { rows: '10M', size: 'Depends on content (avg 50 bytes = 500 MB)', bytes: 500_000_000 },
      { rows: '100M', size: 'Depends on content (avg 50 bytes = 5 GB)', bytes: 5_000_000_000 },
      { rows: '1B', size: 'Depends on content (avg 50 bytes = 50 GB)', bytes: 50_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-character.html',
  },

  name: {
    name: 'NAME',
    slug: 'name',
    category: 'text',
    bytes: 64,
    alignment: 4,
    isVariable: false,
    range: '63 bytes (63 ASCII characters)',
    aliases: [],
    description: 'Fixed 64-byte type used internally for database object names (table names, column names). Not meant for application use — use TEXT or VARCHAR instead.',
    whenToUse: [
      'Never in application tables. Only relevant when querying system catalogs.',
    ],
    commonMistakes: [
      'Using NAME type in application schemas — use TEXT or VARCHAR.',
      'Not understanding the 63-character limit when creating PostgreSQL identifiers.',
    ],
    examples: `-- Only encounter this in system catalogs
SELECT attname, typname
FROM pg_attribute a
JOIN pg_type t ON a.atttypid = t.oid
WHERE attrelid = 'my_table'::regclass;

-- This is why table/column names max out at 63 characters
SELECT length(repeat('x', 100)::name);  -- 63 (truncated!)`,
    conversions: [
      { to: 'TEXT', safety: 'safe', note: 'Always safe' },
    ],
    storageAtScale: [
      { rows: '1M', size: '64 MB', bytes: 64_000_000 },
      { rows: '10M', size: '640 MB', bytes: 640_000_000 },
      { rows: '100M', size: '6.4 GB', bytes: 6_400_000_000 },
      { rows: '1B', size: '64 GB', bytes: 64_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-character.html',
  },

  // ═══════════════════════════════════════════════════════════════
  // DATE/TIME TYPES
  // ═══════════════════════════════════════════════════════════════

  date: {
    name: 'DATE',
    slug: 'date',
    category: 'datetime',
    bytes: 4,
    alignment: 4,
    isVariable: false,
    range: '4713 BC to 5874897 AD',
    aliases: [],
    description: 'Calendar date (year, month, day) without time. 4 bytes. Use when you only care about the day, not the time within that day.',
    whenToUse: [
      'Birth dates, hire dates, expiry dates — anything that is conceptually a day, not a moment',
      'Date-based partitioning keys',
      'Date dimensions in analytics schemas',
      'When time-of-day is irrelevant or stored separately',
    ],
    commonMistakes: [
      'Using DATE for event timestamps — you lose the time component. Use TIMESTAMPTZ.',
      'Storing "created_at" as DATE — you almost always want TIMESTAMPTZ for audit trails.',
      'Not considering timezone: "2024-01-15" means different absolute moments in different timezones.',
      'Using TEXT with ISO format instead of DATE — you lose date arithmetic and validation.',
    ],
    examples: `-- Appropriate uses
CREATE TABLE employees (
  id INTEGER PRIMARY KEY,
  birth_date DATE NOT NULL,
  hire_date DATE NOT NULL
);

-- Date arithmetic
SELECT CURRENT_DATE + INTERVAL '30 days';
SELECT age(DATE '2024-01-01', DATE '1990-06-15');  -- 33 years 6 mons 17 days
SELECT DATE '2024-01-01' - DATE '2023-01-01';      -- 365 (integer days)`,
    conversions: [
      { to: 'TIMESTAMP', safety: 'safe', note: 'Adds 00:00:00 time component' },
      { to: 'TIMESTAMPTZ', safety: 'safe', note: 'Adds 00:00:00 in session timezone' },
      { to: 'TEXT', safety: 'safe', note: 'ISO 8601 format (YYYY-MM-DD)' },
    ],
    storageAtScale: [
      { rows: '1M', size: '4 MB', bytes: 4_000_000 },
      { rows: '10M', size: '40 MB', bytes: 40_000_000 },
      { rows: '100M', size: '400 MB', bytes: 400_000_000 },
      { rows: '1B', size: '4 GB', bytes: 4_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-datetime.html',
    pgVersionNotes: {
      pg14: 'EXTRACT() now returns NUMERIC instead of FLOAT8 for year/month/day (avoids rounding surprises)',
    },
  },

  time: {
    name: 'TIME',
    slug: 'time',
    category: 'datetime',
    bytes: 8,
    alignment: 8,
    isVariable: false,
    range: '00:00:00 to 24:00:00 (microsecond resolution)',
    aliases: ['TIME WITHOUT TIME ZONE'],
    description: 'Time of day without date or timezone. 8 bytes. Rarely useful alone — usually you want TIMESTAMPTZ. Use for recurring schedules or time-of-day patterns.',
    whenToUse: [
      'Store opening/closing hours (business hours definition)',
      'Recurring schedule times (alarm at 07:30 daily)',
      'Time-of-day analysis (peak hours, patterns)',
    ],
    commonMistakes: [
      'Using TIME for timestamps — you lose the date. Use TIMESTAMPTZ.',
      'Storing event times without timezone context — 14:00 means nothing without knowing the timezone.',
      'Not realizing TIME occupies 8 bytes (same as TIMESTAMPTZ!) so there\'s no storage advantage.',
      'Using TIME for duration — use INTERVAL instead.',
    ],
    examples: `-- Business hours
CREATE TABLE business_hours (
  day_of_week SMALLINT NOT NULL,  -- 0=Sun, 6=Sat
  open_time TIME NOT NULL,
  close_time TIME NOT NULL
);

INSERT INTO business_hours VALUES (1, '09:00', '17:30');

-- Time arithmetic
SELECT TIME '17:30' - TIME '09:00';  -- 08:30:00 (interval)`,
    conversions: [
      { to: 'INTERVAL', safety: 'safe', note: 'Treats time as interval from midnight' },
      { to: 'TIMETZ', safety: 'safe', note: 'Adds session timezone' },
      { to: 'TEXT', safety: 'safe', note: 'HH:MM:SS format' },
    ],
    storageAtScale: [
      { rows: '1M', size: '8 MB', bytes: 8_000_000 },
      { rows: '10M', size: '80 MB', bytes: 80_000_000 },
      { rows: '100M', size: '800 MB', bytes: 800_000_000 },
      { rows: '1B', size: '8 GB', bytes: 8_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-datetime.html',
  },

  timetz: {
    name: 'TIMETZ',
    slug: 'timetz',
    category: 'datetime',
    bytes: 12,
    alignment: 8,
    isVariable: false,
    range: '00:00:00+1559 to 24:00:00-1559',
    aliases: ['TIME WITH TIME ZONE'],
    description: 'Time of day with timezone offset. 12 bytes. The PostgreSQL docs explicitly discourage this type — the timezone without a date is ambiguous (DST changes the offset for a zone).',
    whenToUse: [
      'Almost never. The PostgreSQL documentation itself says to avoid this type.',
      'SQL standard compliance where required',
    ],
    commonMistakes: [
      'Using TIMETZ at all — it stores a UTC offset, not a named timezone, so it doesn\'t handle DST.',
      'Thinking TIMETZ solves "what time is it in timezone X" — it doesn\'t without a date.',
      'Not realizing it\'s 12 bytes — larger than TIMESTAMPTZ (8 bytes)!',
    ],
    examples: `-- Generally avoid. If you must:
SELECT TIMETZ '14:00:00+02';  -- 14:00:00+02

-- Better alternative: store TIMESTAMPTZ and extract time in the application timezone
SELECT (TIMESTAMPTZ '2024-01-15 14:00:00 Europe/Amsterdam')::TIME;`,
    conversions: [
      { to: 'TIME', safety: 'lossy', note: 'Drops timezone information' },
      { to: 'TEXT', safety: 'safe', note: 'HH:MM:SS+TZ format' },
    ],
    storageAtScale: [
      { rows: '1M', size: '12 MB', bytes: 12_000_000 },
      { rows: '10M', size: '120 MB', bytes: 120_000_000 },
      { rows: '100M', size: '1.2 GB', bytes: 1_200_000_000 },
      { rows: '1B', size: '12 GB', bytes: 12_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-datetime.html',
  },

  timestamp: {
    name: 'TIMESTAMP',
    slug: 'timestamp',
    category: 'datetime',
    bytes: 8,
    alignment: 8,
    isVariable: false,
    range: '4713 BC to 294276 AD (microsecond resolution)',
    aliases: ['TIMESTAMP WITHOUT TIME ZONE'],
    description: 'Date and time without timezone. 8 bytes. Stores exactly what you insert — no timezone conversion. Use ONLY when you explicitly want timezone-unaware storage (rare). Default to TIMESTAMPTZ instead.',
    whenToUse: [
      'Calendar scheduling where you mean "3pm in whatever timezone the user is in"',
      'Storing dates from external systems that are already timezone-unaware',
      'When you need to preserve the literal wall-clock time regardless of timezone settings',
    ],
    commonMistakes: [
      'Using TIMESTAMP instead of TIMESTAMPTZ — this is the #1 datetime mistake in PostgreSQL.',
      'Assuming TIMESTAMP stores "local time" — it stores no timezone info at all.',
      'Not realizing AT TIME ZONE behaves differently on TIMESTAMP vs TIMESTAMPTZ.',
      'Comparing TIMESTAMP values from different timezones — meaningless without context.',
    ],
    examples: `-- Calendar event (user means 3pm in THEIR timezone)
CREATE TABLE calendar_events (
  id INTEGER PRIMARY KEY,
  event_name TEXT NOT NULL,
  scheduled_at TIMESTAMP NOT NULL,  -- "3pm" regardless of viewer's TZ
  timezone TEXT NOT NULL             -- store the user's timezone separately
);

-- Why TIMESTAMPTZ is usually better:
SET timezone = 'America/New_York';
SELECT '2024-01-15 14:00'::timestamp;    -- 2024-01-15 14:00:00 (always)
SELECT '2024-01-15 14:00'::timestamptz;  -- 2024-01-15 14:00:00-05 (knows the offset)`,
    conversions: [
      { to: 'TIMESTAMPTZ', safety: 'lossy', note: 'Assumes session timezone — can produce wrong results' },
      { to: 'DATE', safety: 'lossy', note: 'Drops time component' },
      { to: 'TIME', safety: 'lossy', note: 'Drops date component' },
      { to: 'TEXT', safety: 'safe', note: 'ISO 8601 without timezone' },
    ],
    storageAtScale: [
      { rows: '1M', size: '8 MB', bytes: 8_000_000 },
      { rows: '10M', size: '80 MB', bytes: 80_000_000 },
      { rows: '100M', size: '800 MB', bytes: 800_000_000 },
      { rows: '1B', size: '8 GB', bytes: 8_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-datetime.html',
    pgVersionNotes: {
      pg14: 'EXTRACT() returns NUMERIC instead of FLOAT8',
    },
  },

  timestamptz: {
    name: 'TIMESTAMPTZ',
    slug: 'timestamptz',
    category: 'datetime',
    bytes: 8,
    alignment: 8,
    isVariable: false,
    range: '4713 BC to 294276 AD (microsecond resolution)',
    aliases: ['TIMESTAMP WITH TIME ZONE'],
    description: 'Date and time with timezone awareness. 8 bytes. Stores internally as UTC microseconds since 2000-01-01. Displays in the session\'s timezone. THIS IS THE DEFAULT CHOICE for any "when did this happen" column.',
    whenToUse: [
      'created_at, updated_at, deleted_at — any audit timestamp',
      'Event times, log timestamps, transaction times',
      'Any column that answers "when did this happen?"',
      'Scheduling future events where you need correct cross-timezone behavior',
    ],
    commonMistakes: [
      'Thinking TIMESTAMPTZ stores the timezone — it doesn\'t. It stores UTC and converts on display.',
      'Using TIMESTAMP WITHOUT TIME ZONE because the name sounds simpler — it\'s almost always wrong.',
      'Not setting your session timezone and getting unexpected display values.',
      'Inserting without timezone info — PostgreSQL assumes the session timezone, which may surprise you.',
    ],
    examples: `-- The correct default for "when did this happen"
CREATE TABLE audit_log (
  id BIGINT PRIMARY KEY,
  action TEXT NOT NULL,
  performed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Timezone conversion on display
SET timezone = 'Europe/Amsterdam';
SELECT NOW();  -- shows Amsterdam time

SET timezone = 'America/New_York';
SELECT NOW();  -- same instant, shows NY time

-- Insert with explicit timezone
INSERT INTO audit_log VALUES (1, 'login', '2024-01-15 14:00:00+05:30');`,
    conversions: [
      { to: 'TIMESTAMP', safety: 'lossy', note: 'Strips timezone awareness — result depends on session timezone' },
      { to: 'DATE', safety: 'lossy', note: 'Drops time component (date depends on timezone!)' },
      { to: 'TIME', safety: 'lossy', note: 'Drops date and timezone' },
      { to: 'TEXT', safety: 'safe', note: 'ISO 8601 with timezone offset' },
      { to: 'BIGINT', safety: 'explicit', note: 'Extract epoch for Unix timestamp' },
    ],
    storageAtScale: [
      { rows: '1M', size: '8 MB', bytes: 8_000_000 },
      { rows: '10M', size: '80 MB', bytes: 80_000_000 },
      { rows: '100M', size: '800 MB', bytes: 800_000_000 },
      { rows: '1B', size: '8 GB', bytes: 8_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-datetime.html',
    pgVersionNotes: {
      pg14: 'EXTRACT() returns NUMERIC instead of FLOAT8',
    },
  },

  interval: {
    name: 'INTERVAL',
    slug: 'interval',
    category: 'datetime',
    bytes: 16,
    alignment: 8,
    isVariable: false,
    range: '-178000000 years to 178000000 years (microsecond resolution)',
    aliases: [],
    description: 'Time span/duration. 16 bytes (stores months, days, and microseconds separately). Use for durations, differences between timestamps, and date arithmetic.',
    whenToUse: [
      'Storing durations (session length, SLA timeouts, retention periods)',
      'Date/time arithmetic (add 30 days to a date)',
      'Defining recurring schedules (every 4 hours, every 2 weeks)',
      'Storing age or time differences',
    ],
    commonMistakes: [
      'Assuming 1 month = 30 days — INTERVAL stores months and days independently.',
      'Not realizing INTERVAL \'1 month\' + INTERVAL \'1 month\' can span different day counts.',
      'Storing intervals as INTEGER seconds when the built-in INTERVAL would be clearer.',
      'Not knowing that INTERVAL fields can be restricted: INTERVAL HOUR TO MINUTE.',
    ],
    examples: `-- Duration storage
CREATE TABLE subscriptions (
  id INTEGER PRIMARY KEY,
  trial_period INTERVAL NOT NULL DEFAULT '14 days',
  billing_cycle INTERVAL NOT NULL DEFAULT '1 month'
);

-- Arithmetic
SELECT NOW() + INTERVAL '30 days';
SELECT age(TIMESTAMP '2024-01-01', TIMESTAMP '1990-06-15');
SELECT INTERVAL '2 hours 30 minutes';
SELECT INTERVAL '1 year 2 months 3 days';

-- Extraction
SELECT EXTRACT(EPOCH FROM INTERVAL '2 hours');  -- 7200`,
    conversions: [
      { to: 'TEXT', safety: 'safe', note: 'PostgreSQL interval format string' },
      { to: 'BIGINT', safety: 'explicit', note: 'Extract epoch (total seconds)' },
    ],
    storageAtScale: [
      { rows: '1M', size: '16 MB', bytes: 16_000_000 },
      { rows: '10M', size: '160 MB', bytes: 160_000_000 },
      { rows: '100M', size: '1.6 GB', bytes: 1_600_000_000 },
      { rows: '1B', size: '16 GB', bytes: 16_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-datetime.html',
    pgVersionNotes: {
      pg17: 'Infinity and -Infinity values added for INTERVAL type',
    },
  },

  // ═══════════════════════════════════════════════════════════════
  // BOOLEAN
  // ═══════════════════════════════════════════════════════════════

  boolean: {
    name: 'BOOLEAN',
    slug: 'boolean',
    category: 'boolean',
    bytes: 1,
    alignment: 1,
    isVariable: false,
    range: 'TRUE, FALSE, NULL',
    aliases: ['BOOL'],
    description: 'Logical boolean (true/false). 1 byte. Simple, clear, and well-optimized. Accepts various input formats (true/false, yes/no, on/off, 1/0, t/f).',
    whenToUse: [
      'Any binary state: is_active, is_deleted, has_verified_email',
      'Feature flags and toggle settings',
      'Soft-delete markers (prefer is_deleted BOOLEAN over deleted_at TIMESTAMPTZ for indexing)',
      'Filtering conditions that benefit from partial indexes',
    ],
    commonMistakes: [
      'Using SMALLINT or CHAR(1) for boolean values — wastes space and loses semantic clarity.',
      'Not considering that BOOLEAN columns have 3 states: TRUE, FALSE, NULL. Make columns NOT NULL unless NULL has meaning.',
      'Naming boolean columns without is_/has_ prefix — "active" is ambiguous, "is_active" is clear.',
      'Not using partial indexes: CREATE INDEX ON users(id) WHERE is_active is much smaller than indexing the whole table.',
    ],
    examples: `-- Standard usage
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE
);

-- Partial index (huge performance win for filtered queries)
CREATE INDEX idx_active_users ON users(id) WHERE is_active;

-- Input formats all work
INSERT INTO users (id, is_active) VALUES
  (1, TRUE), (2, 'yes'), (3, 'on'), (4, '1'), (5, 't');`,
    conversions: [
      { to: 'INTEGER', safety: 'safe', note: 'TRUE→1, FALSE→0' },
      { to: 'TEXT', safety: 'safe', note: 'TRUE→"true", FALSE→"false"' },
    ],
    storageAtScale: [
      { rows: '1M', size: '1 MB', bytes: 1_000_000 },
      { rows: '10M', size: '10 MB', bytes: 10_000_000 },
      { rows: '100M', size: '100 MB', bytes: 100_000_000 },
      { rows: '1B', size: '1 GB', bytes: 1_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-boolean.html',
  },

  // ═══════════════════════════════════════════════════════════════
  // JSON TYPES
  // ═══════════════════════════════════════════════════════════════

  json: {
    name: 'JSON',
    slug: 'json',
    category: 'json',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'Any valid JSON (up to 1 GB)',
    aliases: [],
    description: 'Stores JSON as a validated text string. Preserves whitespace, key order, and duplicate keys. Must be re-parsed on every access. Use JSONB instead unless you need exact text preservation.',
    whenToUse: [
      'When you need to preserve the exact JSON text (including whitespace and key order)',
      'Append-only logging where you never query inside the JSON',
      'When receiving JSON from external systems and need byte-for-byte preservation',
    ],
    commonMistakes: [
      'Using JSON when you should use JSONB — if you query inside the JSON at all, JSONB is faster.',
      'Not realizing JSON re-parses on EVERY access — repeated reads are expensive.',
      'Storing structured relational data as JSON — use proper columns for queryable fields.',
      'Not validating JSON structure at the application layer — JSON accepts any valid JSON.',
    ],
    examples: `-- Rare: preserving exact JSON format
CREATE TABLE api_logs (
  id BIGINT PRIMARY KEY,
  raw_request JSON NOT NULL,   -- preserve exact format
  raw_response JSON NOT NULL
);

-- Parsing cost on every access
SELECT raw_request->>'method' FROM api_logs;  -- parses full JSON each time`,
    conversions: [
      { to: 'JSONB', safety: 'safe', note: 'Converts to binary format (may reorder keys, remove whitespace)' },
      { to: 'TEXT', safety: 'safe', note: 'Returns original JSON text' },
    ],
    storageAtScale: [
      { rows: '1M', size: 'Depends on JSON size', bytes: 500_000_000 },
      { rows: '10M', size: 'Depends on JSON size', bytes: 5_000_000_000 },
      { rows: '100M', size: 'Depends on JSON size', bytes: 50_000_000_000 },
      { rows: '1B', size: 'Depends on JSON size', bytes: 500_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-json.html',
    pgVersionNotes: {
      pg14: 'Subscript access for JSON: SELECT col[\'key\'] (JSON type, not just JSONB)',
      pg17: 'SQL/JSON standard functions added: JSON_EXISTS(), JSON_QUERY(), JSON_VALUE()',
    },
  },

  jsonb: {
    name: 'JSONB',
    slug: 'jsonb',
    category: 'json',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'Any valid JSON (up to 1 GB)',
    aliases: [],
    description: 'Binary JSON. Parsed once on insert, stored in decomposed binary form. Faster reads, supports GIN indexes, containment operators (@>, <@), and jsonpath queries. THE default JSON type.',
    whenToUse: [
      'Semi-structured data that you need to query (user preferences, feature flags, metadata)',
      'Document storage where some fields are queried but schema varies',
      'API response caching where you filter by nested fields',
      'Any JSON you will ever query with -> or ->> operators',
    ],
    commonMistakes: [
      'Storing everything as JSONB when relational columns would be better — extract heavily-queried fields.',
      'Not creating GIN indexes when querying JSONB containment: CREATE INDEX ON t USING GIN(data)',
      'Using -> when you mean ->> (returns JSON vs returns text)',
      'Not knowing about jsonb_set, jsonb_insert for partial updates (avoids rewriting the whole value)',
    ],
    examples: `-- Semi-structured metadata
CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  attributes JSONB NOT NULL DEFAULT '{}'
);

-- GIN index for containment queries
CREATE INDEX idx_products_attrs ON products USING GIN(attributes);

-- Querying
SELECT * FROM products WHERE attributes @> '{"color": "red"}';
SELECT * FROM products WHERE attributes->>'brand' = 'Acme';
SELECT * FROM products WHERE attributes ? 'warranty';

-- Partial update (PG 9.5+)
UPDATE products SET attributes = jsonb_set(attributes, '{stock}', '42');`,
    conversions: [
      { to: 'JSON', safety: 'safe', note: 'Converts to text JSON (key order may differ from original)' },
      { to: 'TEXT', safety: 'safe', note: 'Serializes to JSON text' },
    ],
    storageAtScale: [
      { rows: '1M', size: 'Depends on JSON size (typically 20-50% larger than JSON due to structure)', bytes: 600_000_000 },
      { rows: '10M', size: 'Depends on JSON size', bytes: 6_000_000_000 },
      { rows: '100M', size: 'Depends on JSON size', bytes: 60_000_000_000 },
      { rows: '1B', size: 'Depends on JSON size', bytes: 600_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-json.html',
    pgVersionNotes: {
      pg14: 'Subscript access: jsonb_col[\'key\'] instead of -> operator',
      pg16: 'SQL/JSON standard constructors: JSON_ARRAY(), JSON_OBJECT(), IS JSON predicate',
      pg17: 'SQL/JSON query functions: JSON_EXISTS(), JSON_QUERY(), JSON_VALUE(), JSON_TABLE()',
      pg18: 'JSON_TABLE() enhanced with nested columns and plans',
    },
  },

  // ═══════════════════════════════════════════════════════════════
  // BINARY
  // ═══════════════════════════════════════════════════════════════

  bytea: {
    name: 'BYTEA',
    slug: 'bytea',
    category: 'binary',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'Up to 1 GB',
    aliases: [],
    description: 'Binary byte array. Variable length. Use for small binary data (hashes, tokens, small files). For large files (>1MB), consider external storage with a path/URL reference.',
    whenToUse: [
      'Cryptographic hashes (SHA-256 = 32 bytes, much more efficient than hex TEXT)',
      'Small binary tokens, session IDs, or API keys in binary form',
      'Small images (thumbnails, avatars < 100KB)',
      'Encrypted values that must be stored as opaque binary',
    ],
    commonMistakes: [
      'Storing large files (>1MB) in BYTEA — use object storage (S3) + URL reference.',
      'Storing hashes as hex TEXT (64 chars for SHA-256) instead of BYTEA (32 bytes) — wastes 2x space.',
      'Not understanding BYTEA encoding formats: hex (\\x prefix) vs escape (default depends on PG version).',
      'Querying BYTEA values without proper encoding — use decode()/encode() functions.',
    ],
    examples: `-- Hash storage (efficient)
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  password_hash BYTEA NOT NULL,  -- 32 bytes for SHA-256
  salt BYTEA NOT NULL             -- 16 bytes
);

-- Working with BYTEA
INSERT INTO users VALUES (1, decode('abc123...', 'hex'), gen_random_bytes(16));
SELECT encode(password_hash, 'hex') FROM users;

-- Size comparison
SELECT pg_column_size(decode(repeat('ab', 32), 'hex'));  -- 36 bytes (32 + overhead)
SELECT pg_column_size(repeat('ab', 32));                 -- 68 bytes (64 chars + overhead)`,
    conversions: [
      { to: 'TEXT', safety: 'explicit', note: 'Use encode(col, \'hex\') or encode(col, \'base64\')' },
    ],
    storageAtScale: [
      { rows: '1M', size: 'Depends on data size', bytes: 50_000_000 },
      { rows: '10M', size: 'Depends on data size', bytes: 500_000_000 },
      { rows: '100M', size: 'Depends on data size', bytes: 5_000_000_000 },
      { rows: '1B', size: 'Depends on data size', bytes: 50_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-binary.html',
    pgVersionNotes: {
      pg17: 'Bytea output now uses lowercase hex by default',
      pg18: 'Direct casts between BYTEA and integer types (int2, int4, int8) added',
    },
  },

  // ═══════════════════════════════════════════════════════════════
  // NETWORK TYPES
  // ═══════════════════════════════════════════════════════════════

  inet: {
    name: 'INET',
    slug: 'inet',
    category: 'network',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'IPv4 or IPv6 address with optional subnet mask',
    aliases: [],
    description: 'IP address (v4 or v6) with optional subnet mask. 7 bytes for IPv4, 19 bytes for IPv6. Supports network operators (containment, overlap) and indexing.',
    whenToUse: [
      'Storing user IP addresses (login logs, access logs, rate limiting)',
      'IP allowlists/blocklists with subnet matching',
      'Network configuration storage',
      'Any column where you need IP comparison operators (<<, >>, &&)',
    ],
    commonMistakes: [
      'Storing IPs as TEXT — wastes space (15 bytes for IPv4 text vs 7 bytes INET) and prevents network operators.',
      'Using INET when you need CIDR (networks without host bits).',
      'Not creating GiST indexes for containment queries: CREATE INDEX ON t USING GIST(ip inet_ops).',
      'Assuming INET is only IPv4 — it handles both v4 and v6 transparently.',
    ],
    examples: `-- Access logging
CREATE TABLE access_log (
  id BIGINT PRIMARY KEY,
  client_ip INET NOT NULL,
  accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- GiST index for subnet queries
CREATE INDEX idx_access_ip ON access_log USING GIST(client_ip inet_ops);

-- Network operators
SELECT * FROM access_log WHERE client_ip << '192.168.1.0/24';  -- in subnet
SELECT '192.168.1.5'::inet << '192.168.0.0/16'::cidr;         -- true
SELECT masklen('192.168.1.0/24'::inet);                         -- 24`,
    conversions: [
      { to: 'CIDR', safety: 'lossy', note: 'Zeros out host bits based on mask' },
      { to: 'TEXT', safety: 'safe', note: 'Standard IP notation' },
    ],
    storageAtScale: [
      { rows: '1M', size: '7-19 MB', bytes: 7_000_000 },
      { rows: '10M', size: '70-190 MB', bytes: 70_000_000 },
      { rows: '100M', size: '700 MB - 1.9 GB', bytes: 700_000_000 },
      { rows: '1B', size: '7-19 GB', bytes: 7_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-net-types.html',
  },

  cidr: {
    name: 'CIDR',
    slug: 'cidr',
    category: 'network',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'IPv4 or IPv6 network address',
    aliases: [],
    description: 'Network address (CIDR notation). Like INET but strictly enforces that host bits are zero. Use for representing networks/subnets rather than individual hosts.',
    whenToUse: [
      'Subnet definitions (firewall rules, VPC CIDR blocks, IP ranges)',
      'Network topology storage',
      'When you specifically need to enforce "this is a network, not a host"',
    ],
    commonMistakes: [
      'Using CIDR for host addresses — use INET instead.',
      'Not realizing CIDR rejects \'192.168.1.5/24\' (host bits set) — only \'192.168.1.0/24\' is valid.',
      'Confusing INET and CIDR: INET allows host+mask, CIDR requires clean network addresses.',
    ],
    examples: `-- VPC/subnet management
CREATE TABLE subnets (
  id INTEGER PRIMARY KEY,
  network CIDR NOT NULL,
  description TEXT
);

INSERT INTO subnets VALUES (1, '10.0.0.0/8', 'Private Class A');
INSERT INTO subnets VALUES (2, '192.168.1.0/24', 'Office LAN');

-- CIDR rejects host addresses
SELECT '192.168.1.5/24'::cidr;  -- ERROR: invalid cidr value
SELECT '192.168.1.0/24'::cidr;  -- OK

-- Containment
SELECT * FROM subnets WHERE network >> '10.1.2.3'::inet;`,
    conversions: [
      { to: 'INET', safety: 'safe', note: 'CIDR is a subset of INET' },
      { to: 'TEXT', safety: 'safe', note: 'CIDR notation string' },
    ],
    storageAtScale: [
      { rows: '1M', size: '7-19 MB', bytes: 7_000_000 },
      { rows: '10M', size: '70-190 MB', bytes: 70_000_000 },
      { rows: '100M', size: '700 MB - 1.9 GB', bytes: 700_000_000 },
      { rows: '1B', size: '7-19 GB', bytes: 7_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-net-types.html',
  },

  macaddr: {
    name: 'MACADDR',
    slug: 'macaddr',
    category: 'network',
    bytes: 6,
    alignment: 4,
    isVariable: false,
    range: '6-byte MAC address',
    aliases: [],
    description: 'MAC address (6 bytes). Stores IEEE 802 MAC addresses. More compact and validates format compared to storing as TEXT.',
    whenToUse: [
      'Network device inventory',
      'MAC-based access control lists',
      'Device fingerprinting and tracking',
    ],
    commonMistakes: [
      'Using TEXT for MAC addresses — wastes space (17 chars vs 6 bytes).',
      'Not considering MACADDR8 for EUI-64 addresses.',
    ],
    examples: `-- Device inventory
CREATE TABLE network_devices (
  mac MACADDR PRIMARY KEY,
  hostname TEXT,
  last_seen TIMESTAMPTZ
);

INSERT INTO network_devices VALUES ('08:00:2b:01:02:03', 'server1', NOW());

-- Various input formats accepted
SELECT '08-00-2b-01-02-03'::macaddr;
SELECT '0800.2b01.0203'::macaddr;`,
    conversions: [
      { to: 'MACADDR8', safety: 'safe', note: 'Extends to EUI-64 format (adds ff:fe in middle)' },
      { to: 'TEXT', safety: 'safe', note: 'Standard colon-separated format' },
    ],
    storageAtScale: [
      { rows: '1M', size: '6 MB', bytes: 6_000_000 },
      { rows: '10M', size: '60 MB', bytes: 60_000_000 },
      { rows: '100M', size: '600 MB', bytes: 600_000_000 },
      { rows: '1B', size: '6 GB', bytes: 6_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-net-types.html',
  },

  macaddr8: {
    name: 'MACADDR8',
    slug: 'macaddr8',
    category: 'network',
    bytes: 8,
    alignment: 4,
    isVariable: false,
    range: '8-byte EUI-64 MAC address',
    aliases: [],
    description: 'EUI-64 format MAC address (8 bytes). Extended MAC address format used in IPv6 interface identifiers and newer network standards.',
    whenToUse: [
      'Storing EUI-64 addresses (IPv6 interface identifiers)',
      'When network hardware uses 8-byte identifiers',
    ],
    commonMistakes: [
      'Using MACADDR8 when regular MACADDR (6 bytes) suffices for standard Ethernet MACs.',
    ],
    examples: `-- EUI-64 storage
CREATE TABLE ipv6_interfaces (
  id INTEGER PRIMARY KEY,
  interface_id MACADDR8 NOT NULL
);

INSERT INTO ipv6_interfaces VALUES (1, '08:00:2b:ff:fe:01:02:03');`,
    conversions: [
      { to: 'MACADDR', safety: 'lossy', note: 'Truncates to 6 bytes' },
      { to: 'TEXT', safety: 'safe', note: 'Colon-separated EUI-64 format' },
    ],
    storageAtScale: [
      { rows: '1M', size: '8 MB', bytes: 8_000_000 },
      { rows: '10M', size: '80 MB', bytes: 80_000_000 },
      { rows: '100M', size: '800 MB', bytes: 800_000_000 },
      { rows: '1B', size: '8 GB', bytes: 8_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-net-types.html',
  },

  // ═══════════════════════════════════════════════════════════════
  // UUID
  // ═══════════════════════════════════════════════════════════════

  uuid: {
    name: 'UUID',
    slug: 'uuid',
    category: 'uuid',
    bytes: 16,
    alignment: 1,
    isVariable: false,
    range: '128-bit universally unique identifier',
    aliases: [],
    description: 'Universally Unique Identifier. 16 bytes (vs 36 bytes as TEXT). Use gen_random_uuid() for v4 or consider UUIDv7 (PG18+) for sortable IDs. Compact storage and native validation.',
    whenToUse: [
      'Distributed systems where you can\'t coordinate sequential IDs',
      'Public-facing IDs that shouldn\'t leak creation order (use v4)',
      'Primary keys that need to be generated client-side without DB round-trip',
      'Merge-friendly IDs for multi-master replication or microservices',
    ],
    commonMistakes: [
      'Storing UUIDs as TEXT (36 bytes) instead of UUID type (16 bytes) — 2.25x space waste.',
      'Using UUIDv4 as primary key on high-insert tables — random ordering fragments B-tree indexes.',
      'Not considering UUIDv7 (time-sortable) which avoids the B-tree fragmentation problem.',
      'Generating UUIDs in the app when gen_random_uuid() at the DB level is simpler.',
      'Not realizing UUID columns with B-tree indexes have worse cache behavior than BIGINT.',
    ],
    examples: `-- Standard usage (v4, random)
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- UUIDv7 (PG 18+): time-sortable, better index locality
CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT uuidv7(),
  payload JSONB
);

-- UUID vs TEXT storage comparison
SELECT pg_column_size('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::uuid);  -- 16
SELECT pg_column_size('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'::text);  -- 40`,
    conversions: [
      { to: 'TEXT', safety: 'safe', note: 'Standard hyphenated format (36 chars)' },
      { to: 'BYTEA', safety: 'safe', note: '16-byte binary representation' },
    ],
    storageAtScale: [
      { rows: '1M', size: '16 MB', bytes: 16_000_000 },
      { rows: '10M', size: '160 MB', bytes: 160_000_000 },
      { rows: '100M', size: '1.6 GB', bytes: 1_600_000_000 },
      { rows: '1B', size: '16 GB', bytes: 16_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-uuid.html',
    pgVersionNotes: {
      pg17: 'Added uuid_extract_version() and uuid_extract_timestamp() functions',
      pg18: 'Added uuidv7() and uuidv4() functions for UUID generation',
    },
  },

  // ═══════════════════════════════════════════════════════════════
  // GEOMETRIC TYPES
  // ═══════════════════════════════════════════════════════════════

  point: {
    name: 'POINT',
    slug: 'point',
    category: 'geometric',
    bytes: 16,
    alignment: 8,
    isVariable: false,
    range: 'Two float8 coordinates (x, y)',
    aliases: [],
    description: 'A point in a 2D plane. 16 bytes (two float8 values). For geographic coordinates, consider PostGIS for real-world use; POINT is for simple geometric calculations.',
    whenToUse: [
      'Simple 2D coordinates for geometric calculations',
      'Game/visualization positions',
      'Quick-and-dirty lat/long storage (PostGIS is better for serious geo work)',
    ],
    commonMistakes: [
      'Using POINT for geographic coordinates without PostGIS — you lose earth-curvature-aware distance calculations.',
      'Not knowing about GiST indexing for POINT columns.',
    ],
    examples: `-- Simple positions
CREATE TABLE locations (
  id INTEGER PRIMARY KEY,
  position POINT NOT NULL
);

INSERT INTO locations VALUES (1, '(3.5, 7.2)');

-- Distance operator
SELECT position <-> POINT '(0,0)' AS distance FROM locations;`,
    conversions: [
      { to: 'TEXT', safety: 'safe', note: 'Format: (x,y)' },
    ],
    storageAtScale: [
      { rows: '1M', size: '16 MB', bytes: 16_000_000 },
      { rows: '10M', size: '160 MB', bytes: 160_000_000 },
      { rows: '100M', size: '1.6 GB', bytes: 1_600_000_000 },
      { rows: '1B', size: '16 GB', bytes: 16_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-geometric.html',
  },

  line: {
    name: 'LINE',
    slug: 'line',
    category: 'geometric',
    bytes: 24,
    alignment: 8,
    isVariable: false,
    range: 'Infinite line represented by {A, B, C} (Ax + By + C = 0)',
    aliases: [],
    description: 'Infinite line in 2D plane, represented by linear equation coefficients. 24 bytes.',
    whenToUse: ['Mathematical/geometric computations requiring infinite lines'],
    commonMistakes: ['Confusing LINE (infinite) with LSEG (finite segment)'],
    examples: `SELECT '{1, -1, 0}'::line;  -- y = x`,
    conversions: [{ to: 'TEXT', safety: 'safe', note: 'Format: {A,B,C}' }],
    storageAtScale: [
      { rows: '1M', size: '24 MB', bytes: 24_000_000 },
      { rows: '10M', size: '240 MB', bytes: 240_000_000 },
      { rows: '100M', size: '2.4 GB', bytes: 2_400_000_000 },
      { rows: '1B', size: '24 GB', bytes: 24_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-geometric.html',
  },

  lseg: {
    name: 'LSEG',
    slug: 'lseg',
    category: 'geometric',
    bytes: 32,
    alignment: 8,
    isVariable: false,
    range: 'Line segment defined by two endpoints',
    aliases: [],
    description: 'Finite line segment represented by two endpoints. 32 bytes.',
    whenToUse: ['Geometric computations with finite segments', 'Simple 2D drawing/rendering data'],
    commonMistakes: ['Confusing LSEG (finite) with LINE (infinite)'],
    examples: `SELECT '[(0,0),(1,1)]'::lseg;
SELECT '[(0,0),(1,1)]'::lseg <-> '[(2,0),(2,1)]'::lseg;  -- distance`,
    conversions: [{ to: 'TEXT', safety: 'safe', note: 'Format: [(x1,y1),(x2,y2)]' }],
    storageAtScale: [
      { rows: '1M', size: '32 MB', bytes: 32_000_000 },
      { rows: '10M', size: '320 MB', bytes: 320_000_000 },
      { rows: '100M', size: '3.2 GB', bytes: 3_200_000_000 },
      { rows: '1B', size: '32 GB', bytes: 32_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-geometric.html',
  },

  box: {
    name: 'BOX',
    slug: 'box',
    category: 'geometric',
    bytes: 32,
    alignment: 8,
    isVariable: false,
    range: 'Rectangle defined by two corner points',
    aliases: [],
    description: 'Rectangular box represented by two opposite corners. 32 bytes. Sides are always parallel to axes.',
    whenToUse: ['Bounding boxes for geometric queries', 'Simple rectangular region storage'],
    commonMistakes: ['Assuming BOX can be rotated — it is always axis-aligned'],
    examples: `SELECT '((0,0),(1,1))'::box;
SELECT '((0,0),(2,2))'::box @> '((0.5,0.5),(1,1))'::box;  -- contains`,
    conversions: [{ to: 'TEXT', safety: 'safe', note: 'Format: ((x1,y1),(x2,y2))' }],
    storageAtScale: [
      { rows: '1M', size: '32 MB', bytes: 32_000_000 },
      { rows: '10M', size: '320 MB', bytes: 320_000_000 },
      { rows: '100M', size: '3.2 GB', bytes: 3_200_000_000 },
      { rows: '1B', size: '32 GB', bytes: 32_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-geometric.html',
  },

  path: {
    name: 'PATH',
    slug: 'path',
    category: 'geometric',
    bytes: 'variable',
    alignment: 8,
    isVariable: true,
    range: 'Sequence of connected points (open or closed)',
    aliases: [],
    description: 'A sequence of connected points. Variable size. Can be open (line) or closed (polygon-like). Prefix with [] for open, () for closed.',
    whenToUse: ['Route/path representation in 2D space', 'Connected point sequences'],
    commonMistakes: ['Not distinguishing open [()] vs closed (()) paths'],
    examples: `SELECT '[(0,0),(1,1),(2,0)]'::path;   -- open path
SELECT '((0,0),(1,1),(2,0))'::path;  -- closed path`,
    conversions: [{ to: 'POLYGON', safety: 'lossy', note: 'Only works for closed paths' }],
    storageAtScale: [
      { rows: '1M', size: 'Depends on points per path', bytes: 50_000_000 },
      { rows: '10M', size: 'Depends on points per path', bytes: 500_000_000 },
      { rows: '100M', size: 'Depends on points per path', bytes: 5_000_000_000 },
      { rows: '1B', size: 'Depends on points per path', bytes: 50_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-geometric.html',
  },

  polygon: {
    name: 'POLYGON',
    slug: 'polygon',
    category: 'geometric',
    bytes: 'variable',
    alignment: 8,
    isVariable: true,
    range: 'Closed polygon defined by vertices',
    aliases: [],
    description: 'A closed 2D polygon defined by its vertex points. Variable size. Supports containment tests and area calculations.',
    whenToUse: ['Simple 2D region definitions', 'Containment testing (is point in polygon?)'],
    commonMistakes: ['Using for geographic polygons — use PostGIS GEOMETRY instead'],
    examples: `SELECT '((0,0),(1,0),(1,1),(0,1))'::polygon;  -- unit square
SELECT '((0,0),(1,0),(1,1),(0,1))'::polygon @> '(0.5,0.5)'::point;  -- contains`,
    conversions: [{ to: 'PATH', safety: 'safe', note: 'Becomes a closed path' }],
    storageAtScale: [
      { rows: '1M', size: 'Depends on vertices per polygon', bytes: 50_000_000 },
      { rows: '10M', size: 'Depends on vertices per polygon', bytes: 500_000_000 },
      { rows: '100M', size: 'Depends on vertices per polygon', bytes: 5_000_000_000 },
      { rows: '1B', size: 'Depends on vertices per polygon', bytes: 50_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-geometric.html',
  },

  circle: {
    name: 'CIRCLE',
    slug: 'circle',
    category: 'geometric',
    bytes: 24,
    alignment: 8,
    isVariable: false,
    range: 'Circle defined by center point and radius',
    aliases: [],
    description: 'A circle in 2D space defined by center and radius. 24 bytes (two float8 for center + one float8 for radius).',
    whenToUse: ['Radius-based proximity queries in 2D', 'Simple geometric containment'],
    commonMistakes: ['Using for geographic radius search — PostGIS ST_DWithin is correct for earth distances'],
    examples: `SELECT '<(1,1),5>'::circle;  -- center (1,1), radius 5
SELECT '<(0,0),10>'::circle @> '(3,4)'::point;  -- contains (distance=5 < 10)`,
    conversions: [{ to: 'TEXT', safety: 'safe', note: 'Format: <(x,y),r>' }],
    storageAtScale: [
      { rows: '1M', size: '24 MB', bytes: 24_000_000 },
      { rows: '10M', size: '240 MB', bytes: 240_000_000 },
      { rows: '100M', size: '2.4 GB', bytes: 2_400_000_000 },
      { rows: '1B', size: '24 GB', bytes: 24_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-geometric.html',
  },

  // ═══════════════════════════════════════════════════════════════
  // FULL-TEXT SEARCH
  // ═══════════════════════════════════════════════════════════════

  tsvector: {
    name: 'TSVECTOR',
    slug: 'tsvector',
    category: 'search',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'Normalized lexemes with positional information',
    aliases: [],
    description: 'A sorted list of distinct lexemes (normalized words) with optional position and weight info. Used for full-text search indexing. Generated from text via to_tsvector().',
    whenToUse: [
      'Full-text search on document content (articles, products, descriptions)',
      'Stored generated columns for search performance',
      'When you need ranked search results with ts_rank()',
    ],
    commonMistakes: [
      'Storing raw text in a TSVECTOR column — always use to_tsvector() to normalize.',
      'Not creating a GIN index: CREATE INDEX ON t USING GIN(search_vector)',
      'Forgetting to specify a text search configuration (english, simple, etc.).',
      'Recomputing to_tsvector() on every query instead of storing it in a generated column.',
    ],
    examples: `-- Stored generated column for search
CREATE TABLE articles (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  search_vector TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('english', title), 'A') ||
    setweight(to_tsvector('english', body), 'B')
  ) STORED
);

CREATE INDEX idx_articles_search ON articles USING GIN(search_vector);

-- Querying
SELECT * FROM articles WHERE search_vector @@ to_tsquery('english', 'postgres & indexing');
SELECT ts_rank(search_vector, to_tsquery('english', 'postgres')) FROM articles;`,
    conversions: [
      { to: 'TEXT', safety: 'safe', note: 'Shows normalized lexeme list' },
    ],
    storageAtScale: [
      { rows: '1M', size: 'Depends on text content', bytes: 200_000_000 },
      { rows: '10M', size: 'Depends on text content', bytes: 2_000_000_000 },
      { rows: '100M', size: 'Depends on text content', bytes: 20_000_000_000 },
      { rows: '1B', size: 'Depends on text content', bytes: 200_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-textsearch.html',
    pgVersionNotes: {
      pg15: 'ICU text search dictionaries for better locale-independent stemming',
    },
  },

  tsquery: {
    name: 'TSQUERY',
    slug: 'tsquery',
    category: 'search',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'Boolean combination of lexemes for matching',
    aliases: [],
    description: 'A text search query — normalized lexemes combined with boolean operators (&, |, !, <->). Used to match against TSVECTOR values.',
    whenToUse: [
      'Full-text search queries with boolean logic',
      'Phrase search (lexeme proximity with <-> operator)',
      'Stored search subscriptions or saved searches',
    ],
    commonMistakes: [
      'Using to_tsquery() with unvalidated user input — use websearch_to_tsquery() or plainto_tsquery() instead.',
      'Forgetting that to_tsquery() requires proper syntax (& for AND, | for OR).',
      'Not using the same text search config for both to_tsvector() and to_tsquery().',
    ],
    examples: `-- Different query parsing functions
SELECT to_tsquery('english', 'fat & rat');           -- requires boolean syntax
SELECT plainto_tsquery('english', 'fat rat');         -- implicit AND
SELECT websearch_to_tsquery('english', '"fat rat"');  -- Google-like syntax
SELECT phraseto_tsquery('english', 'fat rat');        -- adjacent words

-- Matching
SELECT 'fat cat sat on a rat'::tsvector @@ 'fat & rat'::tsquery;  -- true
SELECT 'fat cat sat on a rat'::tsvector @@ 'fat & dog'::tsquery;  -- false`,
    conversions: [
      { to: 'TEXT', safety: 'safe', note: 'Shows query expression' },
    ],
    storageAtScale: [
      { rows: '1M', size: 'Small (queries are typically short)', bytes: 50_000_000 },
      { rows: '10M', size: 'Small', bytes: 500_000_000 },
      { rows: '100M', size: 'Small', bytes: 5_000_000_000 },
      { rows: '1B', size: 'Small', bytes: 50_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-textsearch.html',
  },

  // ═══════════════════════════════════════════════════════════════
  // RANGE TYPES
  // ═══════════════════════════════════════════════════════════════

  int4range: {
    name: 'INT4RANGE',
    slug: 'int4range',
    category: 'range',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'Range of INTEGER values',
    aliases: [],
    description: 'A range of integer values. Supports containment (@>), overlap (&&), and exclusion constraints. Perfect for representing integer intervals.',
    whenToUse: [
      'Version ranges (supported_versions int4range)',
      'Age brackets, score ranges',
      'Exclusion constraints (no overlapping ranges)',
    ],
    commonMistakes: [
      'Storing ranges as two separate columns (range_start, range_end) — loses range operators.',
      'Not using GiST indexes for range overlap/containment queries.',
      'Forgetting that integer ranges are canonicalized to [) form (inclusive lower, exclusive upper).',
    ],
    examples: `-- Room bookings with no overlapping floor assignments
CREATE TABLE floor_assignments (
  id INTEGER PRIMARY KEY,
  building TEXT NOT NULL,
  floor_range INT4RANGE NOT NULL,
  EXCLUDE USING GIST (building WITH =, floor_range WITH &&)
);

INSERT INTO floor_assignments VALUES (1, 'HQ', '[1, 5)');
INSERT INTO floor_assignments VALUES (2, 'HQ', '[5, 10)');  -- OK, no overlap
INSERT INTO floor_assignments VALUES (3, 'HQ', '[3, 7)');   -- ERROR: overlaps

-- Operators
SELECT '[1,10)'::int4range @> 5;           -- contains: true
SELECT '[1,5)'::int4range && '[3,8)'::int4range;  -- overlaps: true`,
    conversions: [
      { to: 'INT8RANGE', safety: 'safe', note: 'Widens to BIGINT range' },
      { to: 'TEXT', safety: 'safe', note: 'Format: [lower,upper)' },
    ],
    storageAtScale: [
      { rows: '1M', size: '~14 MB', bytes: 14_000_000 },
      { rows: '10M', size: '~140 MB', bytes: 140_000_000 },
      { rows: '100M', size: '~1.4 GB', bytes: 1_400_000_000 },
      { rows: '1B', size: '~14 GB', bytes: 14_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/rangetypes.html',
    pgVersionNotes: {
      pg14: 'Multirange types added: INT4MULTIRANGE for non-contiguous ranges',
    },
  },

  int8range: {
    name: 'INT8RANGE',
    slug: 'int8range',
    category: 'range',
    bytes: 'variable',
    alignment: 8,
    isVariable: true,
    range: 'Range of BIGINT values',
    aliases: [],
    description: 'A range of bigint values. Same operators as INT4RANGE but for BIGINT bounds.',
    whenToUse: ['Ranges over BIGINT values (large ID ranges, byte ranges in files)'],
    commonMistakes: ['Using when INT4RANGE would suffice — wider alignment means more padding.'],
    examples: `SELECT '[1000000000, 2000000000)'::int8range @> 1500000000::bigint;`,
    conversions: [{ to: 'TEXT', safety: 'safe', note: 'Format: [lower,upper)' }],
    storageAtScale: [
      { rows: '1M', size: '~22 MB', bytes: 22_000_000 },
      { rows: '10M', size: '~220 MB', bytes: 220_000_000 },
      { rows: '100M', size: '~2.2 GB', bytes: 2_200_000_000 },
      { rows: '1B', size: '~22 GB', bytes: 22_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/rangetypes.html',
    pgVersionNotes: {
      pg14: 'Multirange types added: INT8MULTIRANGE for non-contiguous ranges',
    },
  },

  numrange: {
    name: 'NUMRANGE',
    slug: 'numrange',
    category: 'range',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'Range of NUMERIC values',
    aliases: [],
    description: 'A range of numeric (decimal) values. Useful for price ranges, measurement tolerances, or any continuous decimal interval.',
    whenToUse: ['Price ranges (min-max price filters)', 'Measurement tolerances', 'Decimal intervals'],
    commonMistakes: ['Not indexing with GiST for range queries.'],
    examples: `-- Price range filtering
CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  price_range NUMRANGE NOT NULL
);

SELECT * FROM products WHERE price_range @> 29.99::numeric;`,
    conversions: [{ to: 'TEXT', safety: 'safe', note: 'Format: [lower,upper)' }],
    storageAtScale: [
      { rows: '1M', size: '~20 MB', bytes: 20_000_000 },
      { rows: '10M', size: '~200 MB', bytes: 200_000_000 },
      { rows: '100M', size: '~2 GB', bytes: 2_000_000_000 },
      { rows: '1B', size: '~20 GB', bytes: 20_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/rangetypes.html',
    pgVersionNotes: {
      pg14: 'Multirange types added: NUMMULTIRANGE for non-contiguous ranges',
    },
  },

  tsrange: {
    name: 'TSRANGE',
    slug: 'tsrange',
    category: 'range',
    bytes: 'variable',
    alignment: 8,
    isVariable: true,
    range: 'Range of TIMESTAMP values',
    aliases: [],
    description: 'A range of timestamp (without timezone) values. Use TSTZRANGE instead unless you specifically need timezone-unaware ranges.',
    whenToUse: ['Calendar scheduling (timezone-unaware time blocks)', 'When combined with separate timezone tracking'],
    commonMistakes: ['Using TSRANGE when TSTZRANGE is more appropriate (timezone-aware).'],
    examples: `SELECT tsrange('2024-01-01', '2024-02-01');`,
    conversions: [{ to: 'TSTZRANGE', safety: 'lossy', note: 'Assumes session timezone' }],
    storageAtScale: [
      { rows: '1M', size: '~22 MB', bytes: 22_000_000 },
      { rows: '10M', size: '~220 MB', bytes: 220_000_000 },
      { rows: '100M', size: '~2.2 GB', bytes: 2_200_000_000 },
      { rows: '1B', size: '~22 GB', bytes: 22_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/rangetypes.html',
    pgVersionNotes: {
      pg14: 'Multirange types added: TSMULTIRANGE for non-contiguous ranges',
    },
  },

  tstzrange: {
    name: 'TSTZRANGE',
    slug: 'tstzrange',
    category: 'range',
    bytes: 'variable',
    alignment: 8,
    isVariable: true,
    range: 'Range of TIMESTAMPTZ values',
    aliases: [],
    description: 'A range of timezone-aware timestamp values. THE correct type for time-based exclusion constraints (meeting rooms, reservations, validity periods).',
    whenToUse: [
      'Meeting room bookings (no overlapping reservations)',
      'Temporal validity periods (valid_during tstzrange)',
      'Event scheduling with exclusion constraints',
      'Bitemporal data modeling',
    ],
    commonMistakes: [
      'Not using exclusion constraints: EXCLUDE USING GIST (room WITH =, during WITH &&)',
      'Using two TIMESTAMPTZ columns instead of a range — loses overlap operators.',
    ],
    examples: `-- Meeting room booking with no overlaps
CREATE TABLE reservations (
  id INTEGER PRIMARY KEY,
  room_id INTEGER NOT NULL,
  during TSTZRANGE NOT NULL,
  booked_by TEXT NOT NULL,
  EXCLUDE USING GIST (room_id WITH =, during WITH &&)
);

INSERT INTO reservations VALUES (1, 101,
  tstzrange('2024-01-15 09:00+01', '2024-01-15 10:00+01'), 'Alice');

-- Overlap check
SELECT * FROM reservations WHERE during && tstzrange(NOW(), NOW() + '1 hour');`,
    conversions: [{ to: 'TEXT', safety: 'safe', note: 'ISO format range' }],
    storageAtScale: [
      { rows: '1M', size: '~22 MB', bytes: 22_000_000 },
      { rows: '10M', size: '~220 MB', bytes: 220_000_000 },
      { rows: '100M', size: '~2.2 GB', bytes: 2_200_000_000 },
      { rows: '1B', size: '~22 GB', bytes: 22_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/rangetypes.html',
    pgVersionNotes: {
      pg14: 'Multirange types added: TSTZMULTIRANGE for non-contiguous ranges',
    },
  },

  daterange: {
    name: 'DATERANGE',
    slug: 'daterange',
    category: 'range',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'Range of DATE values',
    aliases: [],
    description: 'A range of date values. Perfect for date-based validity periods, booking date ranges, and subscription periods.',
    whenToUse: [
      'Hotel booking dates (check-in to check-out)',
      'Subscription/membership validity periods',
      'Employee tenure or contract dates',
    ],
    commonMistakes: [
      'Storing start_date and end_date as separate columns — loses range operators.',
      'Forgetting that date ranges are canonicalized to [) (inclusive start, exclusive end).',
    ],
    examples: `-- Subscription validity
CREATE TABLE subscriptions (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  valid_during DATERANGE NOT NULL
);

SELECT * FROM subscriptions WHERE valid_during @> CURRENT_DATE;  -- active subs`,
    conversions: [{ to: 'TEXT', safety: 'safe', note: 'Format: [start,end)' }],
    storageAtScale: [
      { rows: '1M', size: '~14 MB', bytes: 14_000_000 },
      { rows: '10M', size: '~140 MB', bytes: 140_000_000 },
      { rows: '100M', size: '~1.4 GB', bytes: 1_400_000_000 },
      { rows: '1B', size: '~14 GB', bytes: 14_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/rangetypes.html',
    pgVersionNotes: {
      pg14: 'Multirange types added: DATEMULTIRANGE for non-contiguous ranges',
    },
  },

  // ═══════════════════════════════════════════════════════════════
  // BIT STRING
  // ═══════════════════════════════════════════════════════════════

  bit: {
    name: 'BIT(n)',
    slug: 'bit',
    category: 'bit',
    bytes: 'variable',
    alignment: 4,
    isVariable: false,
    range: 'Fixed-length bit string',
    aliases: [],
    description: 'Fixed-length bit string. Must be exactly n bits. Use for bitmasks or fixed-width binary flags.',
    whenToUse: [
      'Permission bitmasks (read/write/execute)',
      'Feature flag sets where you need bitwise operations',
      'Protocol headers with fixed bit layouts',
    ],
    commonMistakes: [
      'Using BIT for large bitmaps — BYTEA is more efficient for large binary data.',
      'Not considering that BIT(n) requires exactly n bits — not zero-padded on insert.',
    ],
    examples: `-- Permission flags
CREATE TABLE permissions (
  user_id INTEGER PRIMARY KEY,
  flags BIT(8) NOT NULL DEFAULT B'00000000'
);

-- Bitwise operations
UPDATE permissions SET flags = flags | B'00000100' WHERE user_id = 1;  -- set bit 2
SELECT flags & B'00000100' != B'00000000' FROM permissions;  -- check bit 2`,
    conversions: [
      { to: 'VARBIT', safety: 'safe', note: 'Removes length constraint' },
      { to: 'INTEGER', safety: 'safe', note: 'Interprets as integer (up to 32 bits)' },
    ],
    storageAtScale: [
      { rows: '1M', size: '~(n/8) MB + overhead', bytes: 5_000_000 },
      { rows: '10M', size: '~(n/8)*10 MB + overhead', bytes: 50_000_000 },
      { rows: '100M', size: '~(n/8)*100 MB + overhead', bytes: 500_000_000 },
      { rows: '1B', size: '~(n/8)*1000 MB + overhead', bytes: 5_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-bit.html',
  },

  varbit: {
    name: 'VARBIT(n)',
    slug: 'varbit',
    category: 'bit',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'Variable-length bit string (up to n bits)',
    aliases: ['BIT VARYING(n)'],
    description: 'Variable-length bit string with optional maximum length. Use when bit strings have varying lengths.',
    whenToUse: ['Variable-length bitmasks', 'Bloom filter storage'],
    commonMistakes: ['Using for large bitmaps without considering BYTEA as alternative.'],
    examples: `CREATE TABLE bloom_filters (
  id INTEGER PRIMARY KEY,
  filter VARBIT(1024) NOT NULL
);`,
    conversions: [
      { to: 'BIT(n)', safety: 'lossy', note: 'Must be exact length' },
      { to: 'TEXT', safety: 'safe', note: 'Binary string representation' },
    ],
    storageAtScale: [
      { rows: '1M', size: 'Depends on actual bit lengths', bytes: 10_000_000 },
      { rows: '10M', size: 'Depends on actual bit lengths', bytes: 100_000_000 },
      { rows: '100M', size: 'Depends on actual bit lengths', bytes: 1_000_000_000 },
      { rows: '1B', size: 'Depends on actual bit lengths', bytes: 10_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-bit.html',
  },

  // ═══════════════════════════════════════════════════════════════
  // OTHER TYPES
  // ═══════════════════════════════════════════════════════════════

  xml: {
    name: 'XML',
    slug: 'xml',
    category: 'other',
    bytes: 'variable',
    alignment: 4,
    isVariable: true,
    range: 'Well-formed XML content',
    aliases: [],
    description: 'XML data type that validates and stores well-formed XML. Supports XPath queries. Consider JSONB for new projects unless you specifically need XML.',
    whenToUse: [
      'Storing XML documents from external systems (SOAP, legacy integrations)',
      'When you need server-side XPath queries',
      'Regulatory compliance requiring XML format preservation',
    ],
    commonMistakes: [
      'Using XML for new projects when JSONB would be simpler and more performant.',
      'Not realizing XML comparisons (=, <, >) are not supported — only XPath.',
      'Storing XML as TEXT and losing validation.',
    ],
    examples: `CREATE TABLE xml_docs (
  id INTEGER PRIMARY KEY,
  doc XML NOT NULL
);

INSERT INTO xml_docs VALUES (1, '<root><item id="1">Hello</item></root>');

-- XPath queries
SELECT xpath('/root/item/@id', doc) FROM xml_docs;
SELECT xmlexists('//item' PASSING BY VALUE doc) FROM xml_docs;`,
    conversions: [
      { to: 'TEXT', safety: 'safe', note: 'Returns XML as text string' },
    ],
    storageAtScale: [
      { rows: '1M', size: 'Depends on XML size', bytes: 500_000_000 },
      { rows: '10M', size: 'Depends on XML size', bytes: 5_000_000_000 },
      { rows: '100M', size: 'Depends on XML size', bytes: 50_000_000_000 },
      { rows: '1B', size: 'Depends on XML size', bytes: 500_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-xml.html',
  },

  'pg-lsn': {
    name: 'PG_LSN',
    slug: 'pg-lsn',
    category: 'other',
    bytes: 8,
    alignment: 8,
    isVariable: false,
    range: '0/0 to FFFFFFFF/FFFFFFFF',
    aliases: [],
    description: 'PostgreSQL Log Sequence Number. Used internally to track WAL positions. Relevant for replication monitoring and point-in-time recovery.',
    whenToUse: [
      'Replication monitoring (tracking lag between primary and replica)',
      'Storing WAL positions for logical decoding checkpoints',
      'PITR reference points',
    ],
    commonMistakes: [
      'Using in application tables — this is for infrastructure/DBA tooling only.',
    ],
    examples: `-- Check replication lag
SELECT pg_current_wal_lsn();
SELECT pg_last_wal_receive_lsn();
SELECT pg_current_wal_lsn() - pg_last_wal_receive_lsn() AS lag_bytes;`,
    conversions: [
      { to: 'TEXT', safety: 'safe', note: 'Format: X/X (hex)' },
    ],
    storageAtScale: [
      { rows: '1M', size: '8 MB', bytes: 8_000_000 },
      { rows: '10M', size: '80 MB', bytes: 80_000_000 },
      { rows: '100M', size: '800 MB', bytes: 800_000_000 },
      { rows: '1B', size: '8 GB', bytes: 8_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-pg-lsn.html',
  },

  enum: {
    name: 'ENUM',
    slug: 'enum',
    category: 'other',
    bytes: 4,
    alignment: 4,
    isVariable: false,
    range: 'User-defined set of string labels',
    aliases: [],
    description: 'User-defined enumeration type. 4 bytes storage. Values have a fixed ordering. Efficient for columns with a small, stable set of values. ALTER TYPE to add values is non-blocking in PG12+.',
    whenToUse: [
      'Status fields with a well-defined, rarely-changing set of values',
      'When you want DB-level validation of allowed values',
      'When the natural ordering of values matters (enum values have implicit order)',
    ],
    commonMistakes: [
      'Using ENUM for frequently-changing value sets — you can\'t remove values without recreating the type.',
      'Not realizing you can only ADD values (or add before/after existing) — never remove.',
      'Using ENUM for what should be a foreign key to a lookup table (especially if values change).',
      'Not considering CHECK constraints on TEXT as a simpler alternative.',
    ],
    examples: `-- Create and use an enum
CREATE TYPE order_status AS ENUM ('pending', 'processing', 'shipped', 'delivered', 'cancelled');

CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  status order_status NOT NULL DEFAULT 'pending'
);

-- Add a new value (PG12+: non-blocking)
ALTER TYPE order_status ADD VALUE 'returned' AFTER 'delivered';

-- Alternative: CHECK constraint (simpler to modify)
CREATE TABLE orders_v2 (
  id INTEGER PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled'))
);`,
    conversions: [
      { to: 'TEXT', safety: 'safe', note: 'Returns the enum label' },
    ],
    storageAtScale: [
      { rows: '1M', size: '4 MB', bytes: 4_000_000 },
      { rows: '10M', size: '40 MB', bytes: 40_000_000 },
      { rows: '100M', size: '400 MB', bytes: 400_000_000 },
      { rows: '1B', size: '4 GB', bytes: 4_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-enum.html',
    pgVersionNotes: {
      pg14: 'ALTER TYPE ADD VALUE can run inside a transaction (but not if type was created in same transaction)',
    },
  },

  oid: {
    name: 'OID',
    slug: 'oid',
    category: 'other',
    bytes: 4,
    alignment: 4,
    isVariable: false,
    range: '0 to 4,294,967,295 (unsigned 32-bit)',
    aliases: [],
    description: 'Object identifier. 4 bytes unsigned integer used internally for system catalog references. Rarely needed in application tables.',
    whenToUse: [
      'Referencing system catalog objects programmatically',
      'Working with large objects (lo_create returns OID)',
      'System-level tooling and extensions',
    ],
    commonMistakes: [
      'Using OID as application primary keys — use INTEGER or BIGINT.',
      'Not knowing that OIDs can wrap around (4 billion limit).',
    ],
    examples: `-- System catalog usage
SELECT oid, typname FROM pg_type WHERE typname = 'int4';
SELECT 'my_table'::regclass::oid;  -- get OID of a table

-- Large objects
SELECT lo_create(0);  -- returns OID of new large object`,
    conversions: [
      { to: 'INTEGER', safety: 'safe', note: 'Same storage, different semantics' },
      { to: 'BIGINT', safety: 'safe', note: 'Always safe' },
    ],
    storageAtScale: [
      { rows: '1M', size: '4 MB', bytes: 4_000_000 },
      { rows: '10M', size: '40 MB', bytes: 40_000_000 },
      { rows: '100M', size: '400 MB', bytes: 400_000_000 },
      { rows: '1B', size: '4 GB', bytes: 4_000_000_000 },
    ],
    docsUrl: 'https://www.postgresql.org/docs/current/datatype-oid.html',
  },
};

export function getTypesByCategory(categoryId: string): PgType[] {
  const cat = categories.find(c => c.id === categoryId);
  if (!cat) return [];
  return cat.types.map(slug => types[slug]).filter(Boolean);
}

export function getAllTypes(): PgType[] {
  return Object.values(types);
}

export function searchTypes(query: string): PgType[] {
  const q = query.toLowerCase();
  return Object.values(types).filter(t =>
    t.name.toLowerCase().includes(q) ||
    t.slug.includes(q) ||
    t.aliases.some(a => a.toLowerCase().includes(q)) ||
    t.description.toLowerCase().includes(q)
  );
}
