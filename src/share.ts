import { formatBytes } from "./format.js";
import { mdCell, scoreColor } from "./text.js";
import type { Analysis } from "./types.js";

export function badgeUrl(score: number): string {
  return `https://img.shields.io/badge/dep%20diet-${score}%2F100-${scoreColor(score)}`;
}

/** Compact markdown for a README or PR comment. Contains no repository URL. */
export function formatShare(a: Analysis): string {
  const lines = [
    `![dep diet ${a.score.score}/100](${badgeUrl(a.score.score)})`,
    "",
    `**${formatBytes(a.totalBytes)}** across **${a.packageCount}** packages (${a.directCount} direct), ${a.duplicates.length} duplicated, grade ${a.score.grade}.`,
    "",
    "| Package | Size | Share |",
    "| --- | ---: | ---: |",
  ];
  for (const p of a.heaviest.slice(0, 5)) {
    lines.push(`| ${mdCell(p.name)}@${mdCell(p.version)} | ${formatBytes(p.bytes)} | ${(p.share * 100).toFixed(1)}% |`);
  }
  return lines.join("\n") + "\n";
}
