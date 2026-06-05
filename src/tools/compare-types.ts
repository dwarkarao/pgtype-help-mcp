import { types, PgType } from "../data/types.js";

const typesList = Object.values(types);

function findType(name: string): PgType | undefined {
  const needle = name.toLowerCase().trim();
  return typesList.find(
    (t) =>
      t.name.toLowerCase() === needle ||
      t.slug.toLowerCase() === needle ||
      t.aliases.some((a: string) => a.toLowerCase() === needle)
  );
}

export function compareTypes(typeNames: string[]): string {
  if (typeNames.length < 2) {
    return "Please provide at least 2 type names to compare.";
  }

  const resolved: { name: string; type: PgType | undefined }[] = typeNames.map((n) => ({
    name: n,
    type: findType(n),
  }));

  const notFound = resolved.filter((r) => !r.type);
  if (notFound.length > 0) {
    return `Could not find these types: ${notFound.map((r) => r.name).join(", ")}.\n\nPlease check the names and try again.`;
  }

  const found = resolved.map((r) => r.type!);
  const lines: string[] = [];

  lines.push(`# Comparing: ${found.map((t) => t.name).join(" vs ")}`);
  lines.push("");

  // Table header
  const header = ["Property", ...found.map((t) => t.name)];
  lines.push(`| ${header.join(" | ")} |`);
  lines.push(`| ${header.map(() => "---").join(" | ")} |`);

  // Storage
  lines.push(
    `| Storage | ${found.map((t) => (t.bytes === "variable" ? "variable" : `${t.bytes} bytes`)).join(" | ")} |`
  );

  // Alignment
  lines.push(`| Alignment | ${found.map((t) => `${t.alignment}-byte`).join(" | ")} |`);

  // Category
  lines.push(`| Category | ${found.map((t) => t.category).join(" | ")} |`);

  // Range
  lines.push(`| Range | ${found.map((t) => t.range || "N/A").join(" | ")} |`);

  // Variable length
  lines.push(`| Variable-length | ${found.map((t) => (t.isVariable ? "Yes" : "No")).join(" | ")} |`);

  lines.push("");
  lines.push("## Key differences");
  lines.push("");

  // Highlight notable differences
  const bytesSet = new Set(found.map((t) => String(t.bytes)));
  if (bytesSet.size > 1) {
    lines.push(
      `- **Storage varies:** ${found.map((t) => `${t.name} = ${t.bytes === "variable" ? "variable" : `${t.bytes}B`}`).join(", ")}`
    );
  }

  const alignSet = new Set(found.map((t) => t.alignment));
  if (alignSet.size > 1) {
    lines.push(
      `- **Alignment differs:** ${found.map((t) => `${t.name} = ${t.alignment}B`).join(", ")} (matters for column ordering / padding)`
    );
  }

  const catSet = new Set(found.map((t) => t.category));
  if (catSet.size > 1) {
    lines.push(`- **Different categories:** ${found.map((t) => `${t.name} (${t.category})`).join(", ")}`);
  }

  // Storage at scale comparison
  if (found.every((t) => t.storageAtScale.length > 0)) {
    lines.push("");
    lines.push("## Storage at scale");
    const scaleHeader = ["Rows", ...found.map((t) => t.name)];
    lines.push(`| ${scaleHeader.join(" | ")} |`);
    lines.push(`| ${scaleHeader.map(() => "---").join(" | ")} |`);

    const maxRows = Math.max(...found.map((t) => t.storageAtScale.length));
    for (let i = 0; i < maxRows; i++) {
      const rowLabel = found[0].storageAtScale[i]?.rows || "";
      const sizes = found.map((t) => t.storageAtScale[i]?.size || "N/A");
      lines.push(`| ${rowLabel} | ${sizes.join(" | ")} |`);
    }
  }

  return lines.join("\n");
}
