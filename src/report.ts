import { formatBytes } from "./format.js";
import { sanitize } from "./text.js";
import type { Analysis } from "./types.js";

export interface ReportOptions {
  color?: boolean;
}

/** Color only when stdout is a TTY, NO_COLOR is unset and --no-color was not given. */
export function shouldUseColor(isTTY: boolean, env: NodeJS.ProcessEnv, noColorFlag = false): boolean {
  return isTTY && !noColorFlag && !("NO_COLOR" in env && env.NO_COLOR !== undefined);
}

const BAR_WIDTH = 24;

export function formatReport(a: Analysis, options: ReportOptions = {}): string {
  const color = options.color === true;
  const paint = (code: number, s: string) => (color ? `\u001b[${code}m${s}\u001b[0m` : s);
  const bold = (s: string) => paint(1, s);
  const dim = (s: string) => paint(2, s);
  const scoreCode = a.score.score >= 80 ? 32 : a.score.score >= 60 ? 33 : 31;

  const lines: string[] = [];
  lines.push(bold(`dep-diet report for ${sanitize(a.project.name)}@${sanitize(a.project.version)}`));
  lines.push(dim(a.scope === "prod" ? "Scope: production dependencies only" : "Scope: all installed packages"));
  lines.push("");
  lines.push(bold("Summary"));
  lines.push(`  Total size   ${formatBytes(a.totalBytes)}`);
  lines.push(`  Packages     ${a.packageCount} (${a.directCount} direct, ${a.transitiveCount} transitive)`);
  lines.push(`  Duplicates   ${a.duplicates.length} packages, ${formatBytes(a.wastedBytes)} wasted`);
  if (a.lockfile.status === "used" && a.lockfile.matches === false) {
    lines.push(
      dim(`  Note: package-lock.json lists ${a.lockfile.lockPackages} packages (some optional) but ${a.lockfile.installedPackages} are installed.`),
    );
  } else if (a.lockfile.status === "malformed") {
    lines.push(dim("  Note: package-lock.json could not be read, so dev/prod was inferred from package.json."));
  }
  lines.push("");

  lines.push(bold(`Heaviest packages (top ${a.heaviest.length})`));
  if (a.heaviest.length === 0) lines.push("  (none)");
  const max = a.heaviest[0]?.bytes ?? 0;
  const labels = a.heaviest.map((p) => `${sanitize(p.name)}@${sanitize(p.version)}`);
  const labelWidth = Math.max(0, ...labels.map((l) => l.length));
  a.heaviest.forEach((p, i) => {
    const filled = max > 0 ? Math.max(p.bytes > 0 ? 1 : 0, Math.round((p.bytes / max) * BAR_WIDTH)) : 0;
    const bar = "#".repeat(filled).padEnd(BAR_WIDTH, ".");
    const pct = `${(p.share * 100).toFixed(1)}%`.padStart(6);
    lines.push(`  ${String(i + 1).padStart(2)}. ${labels[i]!.padEnd(labelWidth)}  ${formatBytes(p.bytes).padStart(9)}  ${bar} ${pct}`);
  });
  lines.push("");

  lines.push(bold("Duplicates"));
  if (a.duplicates.length === 0) lines.push("  None found.");
  for (const d of a.duplicates.slice(0, 10)) {
    lines.push(`  ${sanitize(d.name)}: ${d.versions.length} version${d.versions.length === 1 ? "" : "s"}, ${formatBytes(d.wastedBytes)} wasted`);
    for (const v of d.versions) lines.push(dim(`    ${sanitize(v.version)} (${formatBytes(v.bytes)}) ${v.paths.map(sanitize).join(", ")}`));
  }
  if (a.duplicates.length > 10) lines.push(dim(`  ...and ${a.duplicates.length - 10} more`));
  lines.push("");

  lines.push(bold("Lighter alternatives"));
  if (a.alternatives.length === 0) lines.push("  None suggested.");
  for (const m of a.alternatives) {
    lines.push(`  ${sanitize(m.package)} (${formatBytes(m.bytes)})`);
    lines.push(`    Try: ${m.alternatives.map((o) => `${o.name}${o.kind === "native" ? " (built-in)" : ""}`).join(", ")}`);
    lines.push(dim(`    ${m.reason}${m.approxSavings ? ` Savings: ${m.approxSavings}.` : ""}`));
  }
  lines.push("");

  lines.push(paint(scoreCode, bold(`Diet score: ${a.score.score}/100`)) + ` ${a.score.summary}`);
  return lines.join("\n") + "\n";
}
