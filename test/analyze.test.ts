import { afterEach, describe, expect, it } from "vitest";
import { analyze } from "../src/analyze.js";
import { scan } from "../src/scan.js";
import { cleanup, tmpDir, writePackage, writeProject } from "./support/make-tree.js";

afterEach(cleanup);

function fixture() {
  const root = tmpDir();
  writeProject(root, { name: "app", version: "1.0.0", dependencies: { moment: "2", lodash: "4", small: "1" }, devDependencies: { devtool: "1" } });
  const sizes = {
    moment: writePackage(root, "node_modules/moment", { name: "moment", version: "2.0.0" }, { "m.js": 5000 }),
    lodash: writePackage(root, "node_modules/lodash", { name: "lodash", version: "4.17.21", dependencies: { dup: "1" } }, { "l.js": 3000 }),
    small: writePackage(root, "node_modules/small", { name: "small", version: "1.0.0", dependencies: { dup: "2" } }, { "s.js": 100 }),
    devtool: writePackage(root, "node_modules/devtool", { name: "devtool", version: "1.0.0" }, { "d.js": 2000 }),
    dup1: writePackage(root, "node_modules/dup", { name: "dup", version: "1.0.0" }, { "d.js": 800 }),
    dup2: writePackage(root, "node_modules/small/node_modules/dup", { name: "dup", version: "2.0.0" }, { "d.js": 400 }),
  };
  return { root, sizes };
}

describe("analyze", () => {
  it("totals, direct and transitive counts", () => {
    const { root, sizes } = fixture();
    const a = analyze(scan(root));
    expect(a.totalBytes).toBe(Object.values(sizes).reduce((x, y) => x + y, 0));
    expect(a.packageCount).toBe(6);
    expect(a.directCount).toBe(4);
    expect(a.transitiveCount).toBe(2);
    expect(a.scope).toBe("all");
  });

  it("lists the heaviest packages in order, limited by top", () => {
    const { root } = fixture();
    const a = analyze(scan(root), { top: 2 });
    expect(a.heaviest.map((p) => p.name)).toEqual(["moment", "lodash"]);
    expect(a.heaviest[0]!.share).toBeCloseTo(a.heaviest[0]!.bytes / a.totalBytes);
  });

  it("finds duplicates and wasted bytes", () => {
    const { root, sizes } = fixture();
    const a = analyze(scan(root));
    expect(a.duplicates).toHaveLength(1);
    const d = a.duplicates[0]!;
    expect(d.name).toBe("dup");
    expect(d.versions.map((v) => v.version)).toEqual(["1.0.0", "2.0.0"]);
    expect(d.versions[1]!.paths).toEqual(["node_modules/small/node_modules/dup"]);
    expect(d.wastedBytes).toBe(sizes.dup2);
    expect(a.wastedBytes).toBe(sizes.dup2);
  });

  it("matches known alternatives with combined size", () => {
    const { root, sizes } = fixture();
    const a = analyze(scan(root));
    expect(a.alternatives.map((m) => m.package)).toEqual(["moment", "lodash"]);
    expect(a.alternatives[0]!.bytes).toBe(sizes.moment);
    expect(a.alternatives[0]!.alternatives.length).toBeGreaterThan(0);
  });

  it("--prod excludes dev-only packages", () => {
    const { root, sizes } = fixture();
    const all = analyze(scan(root));
    const prod = analyze(scan(root), { prod: true });
    expect(prod.scope).toBe("prod");
    expect(prod.packageCount).toBe(all.packageCount - 1);
    expect(prod.totalBytes).toBe(all.totalBytes - sizes.devtool);
    expect(prod.heaviest.map((p) => p.name)).not.toContain("devtool");
  });

  it("handles a project with an empty node_modules", () => {
    const root = tmpDir();
    writeProject(root, { name: "app" });
    writePackage(root, "node_modules/.keep", { name: "k", version: "1.0.0" });
    const a = analyze(scan(root));
    expect(a.packageCount).toBe(0);
    expect(a.score.score).toBe(100);
    expect(a.heaviest).toEqual([]);
  });
});
