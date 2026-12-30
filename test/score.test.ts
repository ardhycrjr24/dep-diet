import { describe, expect, it } from "vitest";
import { alternatives } from "../src/alternatives.js";
import { formatBytes, parseSize } from "../src/format.js";
import { computeScore, gradeFor } from "../src/score.js";

const MB = 1024 * 1024;
const base = { totalBytes: 20 * MB, packageCount: 100, wastedBytes: 0, alternativeBytes: 0 };

describe("computeScore", () => {
  it("gives an empty tree 100 and stays within 0..100", () => {
    expect(computeScore({ totalBytes: 0, packageCount: 0, wastedBytes: 0, alternativeBytes: 0 }).score).toBe(100);
    const worst = computeScore({ totalBytes: 1e12, packageCount: 1e6, wastedBytes: 1e12, alternativeBytes: 1e12 });
    expect(worst.score).toBe(0);
    expect(worst.score).toBeGreaterThanOrEqual(0);
  });

  it("matches the documented formula", () => {
    const r = computeScore({ totalBytes: 90 * MB, packageCount: 150, wastedBytes: 9 * MB, alternativeBytes: 45 * MB });
    expect(r.penalties.size).toBeCloseTo(10 * Math.log2(10));
    expect(r.penalties.count).toBeCloseTo(10);
    expect(r.penalties.duplicates).toBeCloseTo(10);
    expect(r.penalties.alternatives).toBeCloseTo(20);
    expect(r.score).toBe(Math.round(100 - r.penalties.size - 10 - 10 - 20));
  });

  it("is monotonic: bigger, more packages, more waste, more alternatives lower the score", () => {
    const b = computeScore(base).score;
    expect(computeScore({ ...base, totalBytes: 200 * MB }).score).toBeLessThan(b);
    expect(computeScore({ ...base, packageCount: 800 }).score).toBeLessThan(b);
    expect(computeScore({ ...base, wastedBytes: 5 * MB }).score).toBeLessThan(b);
    expect(computeScore({ ...base, alternativeBytes: 10 * MB }).score).toBeLessThan(b);
  });

  it("a light tree scores high", () => {
    expect(computeScore({ totalBytes: 200_000, packageCount: 5, wastedBytes: 0, alternativeBytes: 0 }).score).toBeGreaterThanOrEqual(90);
  });

  it("maps scores to grades and produces a summary", () => {
    expect(gradeFor(95).letter).toBe("A");
    expect(gradeFor(85).letter).toBe("B");
    expect(gradeFor(75).letter).toBe("C");
    expect(gradeFor(65).letter).toBe("D");
    expect(gradeFor(10).letter).toBe("F");
    expect(computeScore(base).summary).toContain("20.0 MB across 100 packages");
  });
});

describe("format", () => {
  it("formats bytes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1023)).toBe("1023 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(1.5 * MB)).toBe("1.5 MB");
    expect(formatBytes(3 * 1024 * MB)).toBe("3.0 GB");
  });

  it("parses sizes", () => {
    expect(parseSize("50MB")).toBe(50 * MB);
    expect(parseSize("1.5GB")).toBe(1.5 * 1024 * MB);
    expect(parseSize("800kb")).toBe(800 * 1024);
    expect(parseSize("1234")).toBe(1234);
    expect(parseSize("2 mb")).toBe(2 * MB);
  });

  it("rejects invalid sizes", () => {
    for (const bad of ["", "abc", "-5MB", "10XB", "MB", "1..2MB"]) expect(() => parseSize(bad)).toThrow(/Invalid size/);
  });
});

describe("alternatives map", () => {
  it("has unique package names and well-formed entries", () => {
    const names = alternatives.map((a) => a.package);
    expect(new Set(names).size).toBe(names.length);
    for (const a of alternatives) {
      expect(a.alternatives.length).toBeGreaterThan(0);
      expect(a.reason.length).toBeGreaterThan(0);
      for (const o of a.alternatives) expect(["package", "native"]).toContain(o.kind);
    }
    for (const n of ["moment", "lodash", "request", "axios", "chalk", "uuid", "rimraf", "dotenv", "classnames"]) expect(names).toContain(n);
  });
});
