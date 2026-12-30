import type { Penalties, ScoreResult } from "./types.js";
import { formatBytes } from "./format.js";

export interface ScoreInput {
  totalBytes: number;
  packageCount: number;
  /** Bytes wasted by duplicate copies. */
  wastedBytes: number;
  /** Bytes in packages that have a known lighter alternative. */
  alternativeBytes: number;
}

const MB = 1024 * 1024;

/**
 * Diet score, 100 minus four capped penalties (all deterministic):
 *   size         = min(40, 10 * log2(1 + totalMB / 10))      150 MB or more reaches 40
 *   count        = min(20, 5 * log2(1 + packageCount / 50))  750 packages or more reaches 20
 *   duplicates   = min(20, 100 * wastedBytes / totalBytes)   20% waste reaches 20
 *   alternatives = min(20, 40 * alternativeBytes / totalBytes)  50% of bytes reaches 20
 * The result is rounded and clamped to 0..100.
 */
export function computeScore(input: ScoreInput): ScoreResult {
  const totalMB = Math.max(0, input.totalBytes) / MB;
  const share = (n: number) => (input.totalBytes > 0 ? Math.min(1, Math.max(0, n / input.totalBytes)) : 0);
  const penalties: Penalties = {
    size: Math.min(40, 10 * Math.log2(1 + totalMB / 10)),
    count: Math.min(20, 5 * Math.log2(1 + Math.max(0, input.packageCount) / 50)),
    duplicates: Math.min(20, 100 * share(input.wastedBytes)),
    alternatives: Math.min(20, 40 * share(input.alternativeBytes)),
  };
  const total = penalties.size + penalties.count + penalties.duplicates + penalties.alternatives;
  const score = Math.max(0, Math.min(100, Math.round(100 - total)));
  const { letter, label } = gradeFor(score);
  const summary = `${letter} (${label}): ${formatBytes(input.totalBytes)} across ${input.packageCount} packages, ${Math.round(
    share(input.wastedBytes) * 100,
  )}% duplicate waste.`;
  return { score, grade: letter, label, summary, penalties };
}

export function gradeFor(score: number): { letter: string; label: string } {
  if (score >= 90) return { letter: "A", label: "lean" };
  if (score >= 80) return { letter: "B", label: "healthy" };
  if (score >= 70) return { letter: "C", label: "getting heavy" };
  if (score >= 60) return { letter: "D", label: "overweight" };
  return { letter: "F", label: "needs a serious diet" };
}
