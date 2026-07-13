interface Detection {
  value: string;
  type: string;
  confidence: "high" | "medium" | "low";
  reasoning: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATETIME_REGEX = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const IPV4_REGEX = /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/;
const IPV6_REGEX = /^([0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}(\/\d{1,3})?$/i;
const IPV6_COMPRESSED_REGEX = /^::([0-9a-f]{1,4}:)*[0-9a-f]{0,4}(\/\d{1,3})?$/i;
const TIME_REGEX = /^\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?$/;
const TIMETZ_REGEX = /^\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?[+-]\d{2}(:\d{2})?$/;
const MAC_REGEX = /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i;
const MAC8_REGEX = /^([0-9a-f]{2}[:-]){7}[0-9a-f]{2}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_REGEX = /^https?:\/\/.+/i;
const BOOLEAN_VALUES = new Set(["true", "false", "t", "f", "yes", "no", "y", "n", "1", "0"]);

function detectSingleValue(value: string): Detection {
  const trimmed = value.trim();

  // UUID
  if (UUID_REGEX.test(trimmed)) {
    return { value: trimmed, type: "uuid", confidence: "high", reasoning: "Matches UUID v1-v7 format (8-4-4-4-12 hex)" };
  }

  // ISO datetime
  if (ISO_DATETIME_REGEX.test(trimmed)) {
    const hasTZ = /Z|[+-]\d{2}/.test(trimmed);
    return {
      value: trimmed,
      type: "timestamptz",
      confidence: "high",
      reasoning: hasTZ
        ? "ISO 8601 datetime with timezone offset"
        : "ISO 8601 datetime (recommend TIMESTAMPTZ even without explicit TZ)",
    };
  }

  // ISO date
  if (ISO_DATE_REGEX.test(trimmed)) {
    return { value: trimmed, type: "date", confidence: "high", reasoning: "ISO 8601 date format (YYYY-MM-DD)" };
  }

  // MAC address (8 octets first, since it's more specific)
  if (MAC8_REGEX.test(trimmed)) {
    return { value: trimmed, type: "macaddr8", confidence: "high", reasoning: "EUI-64 MAC address (8 octets)" };
  }

  // MAC address (6 octets)
  if (MAC_REGEX.test(trimmed)) {
    return { value: trimmed, type: "macaddr", confidence: "high", reasoning: "MAC address (6 octets, colon/hyphen-separated)" };
  }

  // IPv4
  if (IPV4_REGEX.test(trimmed)) {
    const parts = trimmed.split("/")[0].split(".");
    const validOctets = parts.every((p) => parseInt(p) <= 255);
    if (validOctets) {
      return { value: trimmed, type: "inet", confidence: "high", reasoning: "IPv4 address" + (trimmed.includes("/") ? " with CIDR notation" : "") };
    }
  }

  // Time of day (check before IPv6 — "14:30:00" is all valid hex and would false-match)
  if (TIMETZ_REGEX.test(trimmed)) {
    return { value: trimmed, type: "timetz", confidence: "high", reasoning: "Time with timezone offset (HH:MM:SS±TZ)" };
  }
  if (TIME_REGEX.test(trimmed)) {
    return { value: trimmed, type: "time", confidence: "high", reasoning: "Time value (HH:MM:SS format)" };
  }

  // IPv6 — require at least one hex letter to distinguish from time-like all-digit values,
  // or the compressed :: form
  if ((IPV6_REGEX.test(trimmed) && /[a-f]/i.test(trimmed)) || IPV6_COMPRESSED_REGEX.test(trimmed)) {
    return { value: trimmed, type: "inet", confidence: "high", reasoning: "IPv6 address" + (trimmed.includes("/") ? " with CIDR prefix" : "") };
  }

  // JSON object or array
  if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
    try {
      JSON.parse(trimmed);
      return { value: trimmed, type: "jsonb", confidence: "high", reasoning: "Valid JSON — use JSONB for indexable binary storage (preferred over JSON in almost all cases)" };
    } catch {
      // Not valid JSON, fall through
    }
  }

  // Boolean
  if (BOOLEAN_VALUES.has(trimmed.toLowerCase())) {
    return { value: trimmed, type: "boolean", confidence: "high", reasoning: `Recognized boolean value: "${trimmed}"` };
  }

  // Integer
  if (/^-?\d+$/.test(trimmed)) {
    const num = BigInt(trimmed);
    if (num >= -32768n && num <= 32767n) {
      return { value: trimmed, type: "integer", confidence: "medium", reasoning: "Fits in SMALLINT but INTEGER is the default recommendation for safety margin" };
    }
    if (num >= -2147483648n && num <= 2147483647n) {
      return { value: trimmed, type: "integer", confidence: "high", reasoning: "Integer within INT4 range (-2.1B to 2.1B)" };
    }
    if (num >= -9223372036854775808n && num <= 9223372036854775807n) {
      return { value: trimmed, type: "bigint", confidence: "high", reasoning: "Integer exceeds INT4 range, requires BIGINT" };
    }
    return { value: trimmed, type: "numeric", confidence: "medium", reasoning: "Integer exceeds BIGINT range, requires NUMERIC for arbitrary precision" };
  }

  // Float / decimal number
  if (/^-?\d+\.\d+$/.test(trimmed) || /^-?\d+[eE][+-]?\d+$/.test(trimmed) || /^-?\d+\.\d+[eE][+-]?\d+$/.test(trimmed)) {
    // Check if it looks like money (2 decimal places)
    if (/^-?\d+\.\d{2}$/.test(trimmed)) {
      return { value: trimmed, type: "numeric", confidence: "medium", reasoning: "Decimal with 2 places — likely monetary. Use NUMERIC(precision, 2) for exact representation." };
    }
    return { value: trimmed, type: "numeric", confidence: "medium", reasoning: "Decimal number — NUMERIC for exact math, DOUBLE PRECISION for fast approximate math" };
  }

  // Email
  if (EMAIL_REGEX.test(trimmed)) {
    return { value: trimmed, type: "text", confidence: "high", reasoning: "Email address — use TEXT with a CHECK constraint or citext for case-insensitive matching" };
  }

  // URL
  if (URL_REGEX.test(trimmed)) {
    return { value: trimmed, type: "text", confidence: "high", reasoning: "URL — use TEXT (no PG-specific URL type)" };
  }

  // Default: text
  return { value: trimmed, type: "text", confidence: "low", reasoning: "No specific pattern detected — TEXT is the safest default for arbitrary strings" };
}

export function detectTypes(values: string[]): string {
  if (values.length === 0) {
    return "No values provided. Please pass an array of sample values to detect their PostgreSQL types.";
  }

  const detections = values.map(detectSingleValue);

  const lines: string[] = [];
  lines.push(`# Type Detection Results`);
  lines.push(`**Values analyzed:** ${detections.length}`);
  lines.push("");

  // Summary of unique types detected
  const typeCounts = new Map<string, number>();
  for (const d of detections) {
    typeCounts.set(d.type, (typeCounts.get(d.type) || 0) + 1);
  }

  if (detections.length > 1) {
    lines.push("## Summary");
    lines.push("");
    for (const [type, count] of typeCounts.entries()) {
      lines.push(`- **${type}**: ${count} value${count > 1 ? "s" : ""}`);
    }
    lines.push("");

    // If all values map to same type, give a clear recommendation
    if (typeCounts.size === 1) {
      const [type] = typeCounts.keys();
      lines.push(`**Recommendation:** All values are consistent — use **${type}**.`);
      lines.push("");
    }
  }

  lines.push("## Details");
  lines.push("");

  for (const d of detections) {
    lines.push(`### \`${d.value}\``);
    lines.push(`- **Type:** ${d.type}`);
    lines.push(`- **Confidence:** ${d.confidence}`);
    lines.push(`- **Reasoning:** ${d.reasoning}`);
    lines.push("");
  }

  return lines.join("\n");
}
