import { findAlternative } from "./alternatives.js";
import { computeScore } from "./score.js";
import type { Analysis, AlternativeMatch, Duplicate, PackageInfo, ScanResult } from "./types.js";

export interface AnalyzeOptions {
  /** Number of heaviest packages to include. Default 10. */
  top?: number;
  /** Exclude packages only needed for development. */
  prod?: boolean;
}

export function analyze(scanResult: ScanResult, options: AnalyzeOptions = {}): Analysis {
  const top = options.top ?? 10;
  const prod = options.prod === true;
  const packages = prod ? scanResult.packages.filter((p) => !p.dev) : scanResult.packages;

  const totalBytes = packages.reduce((sum, p) => sum + p.bytes, 0);
  const directCount = packages.filter((p) => p.direct).length;

  const heaviest = [...packages]
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name) || a.path.localeCompare(b.path))
    .slice(0, Math.max(0, top))
    .map((p) => ({ ...p, share: totalBytes > 0 ? p.bytes / totalBytes : 0 }));

  const groups = new Map<string, PackageInfo[]>();
  for (const p of packages) {
    const list = groups.get(p.name);
    if (list) list.push(p);
    else groups.set(p.name, [p]);
  }

  const duplicates: Duplicate[] = [];
  const alternatives: AlternativeMatch[] = [];
  for (const [name, copies] of groups) {
    if (copies.length > 1) {
      const byVersion = new Map<string, { version: string; bytes: number; paths: string[] }>();
      for (const c of copies) {
        const v = byVersion.get(c.version) ?? { version: c.version, bytes: 0, paths: [] };
        v.bytes += c.bytes;
        v.paths.push(c.path);
        byVersion.set(c.version, v);
      }
      const sum = copies.reduce((s, c) => s + c.bytes, 0);
      duplicates.push({
        name,
        versions: [...byVersion.values()].sort((a, b) => b.bytes - a.bytes || a.version.localeCompare(b.version)),
        wastedBytes: sum - Math.max(...copies.map((c) => c.bytes)),
      });
    }
    const alt = findAlternative(name);
    if (alt) {
      alternatives.push({
        ...alt,
        bytes: copies.reduce((s, c) => s + c.bytes, 0),
        versions: [...new Set(copies.map((c) => c.version))].sort(),
      });
    }
  }
  duplicates.sort((a, b) => b.wastedBytes - a.wastedBytes || a.name.localeCompare(b.name));
  alternatives.sort((a, b) => b.bytes - a.bytes || a.package.localeCompare(b.package));

  const wastedBytes = duplicates.reduce((s, d) => s + d.wastedBytes, 0);
  const alternativeBytes = alternatives.reduce((s, a) => s + a.bytes, 0);

  return {
    project: { name: scanResult.project.name, version: scanResult.project.version },
    scope: prod ? "prod" : "all",
    totalBytes,
    packageCount: packages.length,
    directCount,
    transitiveCount: packages.length - directCount,
    heaviest,
    duplicates,
    wastedBytes,
    alternatives,
    lockfile: scanResult.lockfile,
    score: computeScore({ totalBytes, packageCount: packages.length, wastedBytes, alternativeBytes }),
  };
}
