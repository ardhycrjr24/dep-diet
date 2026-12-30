import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { scan, ScanError } from "../src/scan.js";
import { cleanup, tmpDir, writePackage, writeProject } from "./support/make-tree.js";

afterEach(cleanup);

const byName = (r: ReturnType<typeof scan>, n: string) => r.packages.filter((p) => p.name === n);

describe("scan", () => {
  it("computes exact sizes, direct flags, nested and scoped packages", () => {
    const root = tmpDir();
    writeProject(root, { name: "app", version: "1.2.3", dependencies: { a: "1", "@s/b": "1" } });
    const a = writePackage(root, "node_modules/a", { name: "a", version: "1.0.0" }, { "index.js": 1000, "lib/x.js": 234 });
    const sb = writePackage(root, "node_modules/@s/b", { name: "@s/b", version: "2.0.0" }, { "i.js": 500 });
    const nested = writePackage(root, "node_modules/a/node_modules/c", { name: "c", version: "3.0.0" }, { "c.js": 77 });
    const r = scan(root);
    expect(r.project).toMatchObject({ name: "app", version: "1.2.3" });
    expect(r.packages).toHaveLength(3);
    expect(byName(r, "a")[0]).toMatchObject({ bytes: a, direct: true, path: "node_modules/a", version: "1.0.0" });
    expect(byName(r, "@s/b")[0]).toMatchObject({ bytes: sb, direct: true });
    expect(byName(r, "c")[0]).toMatchObject({ bytes: nested, direct: false, path: "node_modules/a/node_modules/c" });
  });

  it("skips .bin and .cache", () => {
    const root = tmpDir();
    writeProject(root, { name: "app" });
    writePackage(root, "node_modules/a", { name: "a", version: "1.0.0" });
    writePackage(root, "node_modules/.bin", { name: "bin", version: "1.0.0" });
    writePackage(root, "node_modules/.cache", { name: "cache", version: "1.0.0" });
    expect(scan(root).packages.map((p) => p.name)).toEqual(["a"]);
  });

  it("does not loop on symlink cycles and does not double count symlinks", () => {
    const root = tmpDir();
    writeProject(root, { name: "app", dependencies: { a: "1", b: "1" } });
    const a = writePackage(root, "node_modules/a", { name: "a", version: "1.0.0" }, { "f.js": 100 });
    fs.symlinkSync(path.join(root, "node_modules"), path.join(root, "node_modules/a/loop"), "dir");
    fs.symlinkSync(path.join(root, "node_modules/a"), path.join(root, "node_modules/b"), "dir");
    const r = scan(root);
    expect(r.packages).toHaveLength(1);
    expect(r.packages[0]!.bytes).toBe(a);
    expect(r.packages[0]!.direct).toBe(true);
  });

  it("counts hardlinked files once", () => {
    const root = tmpDir();
    writeProject(root, { name: "app" });
    const a = writePackage(root, "node_modules/a", { name: "a", version: "1.0.0" }, { "f.js": 4000 });
    writePackage(root, "node_modules/b", { name: "b", version: "1.0.0" });
    fs.linkSync(path.join(root, "node_modules/a/f.js"), path.join(root, "node_modules/b/f.js"));
    const r = scan(root);
    expect(byName(r, "a")[0]!.bytes).toBe(a);
    expect(byName(r, "b")[0]!.bytes).toBe(JSON.stringify({ name: "b", version: "1.0.0" }).length);
  });

  it("finds pnpm-style packages through symlinks without duplicating", () => {
    const root = tmpDir();
    writeProject(root, { name: "app", dependencies: { a: "1" } });
    const a = writePackage(root, "node_modules/.pnpm/a@1.0.0/node_modules/a", { name: "a", version: "1.0.0" }, { "f.js": 300 });
    writePackage(root, "node_modules/.pnpm/z@1.0.0/node_modules/z", { name: "z", version: "1.0.0" }, { "f.js": 50 });
    fs.symlinkSync(path.join(root, "node_modules/.pnpm/a@1.0.0/node_modules/a"), path.join(root, "node_modules/a"), "dir");
    const r = scan(root);
    expect(r.packages.map((p) => p.name).sort()).toEqual(["a", "z"]);
    expect(byName(r, "a")[0]).toMatchObject({ bytes: a, direct: true });
    expect(byName(r, "z")[0]!.direct).toBe(false);
  });

  it("marks dev packages from reachability without a lockfile", () => {
    const root = tmpDir();
    writeProject(root, { name: "app", dependencies: { a: "1" }, devDependencies: { d: "1" } });
    writePackage(root, "node_modules/a", { name: "a", version: "1.0.0", dependencies: { shared: "1", p: "1" } });
    writePackage(root, "node_modules/d", { name: "d", version: "1.0.0", dependencies: { shared: "1", onlydev: "1" } });
    writePackage(root, "node_modules/shared", { name: "shared", version: "1.0.0" });
    writePackage(root, "node_modules/p", { name: "p", version: "1.0.0" });
    writePackage(root, "node_modules/onlydev", { name: "onlydev", version: "1.0.0" });
    const r = scan(root);
    const dev = r.packages.filter((p) => p.dev).map((p) => p.name).sort();
    expect(dev).toEqual(["d", "onlydev"]);
    expect(r.lockfile.status).toBe("none");
  });

  it("uses package-lock.json dev flags and cross-checks the count", () => {
    const root = tmpDir();
    writeProject(root, { name: "app", dependencies: { a: "1" }, devDependencies: { d: "1" } });
    writePackage(root, "node_modules/a", { name: "a", version: "1.0.0" });
    writePackage(root, "node_modules/d", { name: "d", version: "1.0.0" });
    writePackage(root, "node_modules/t", { name: "t", version: "1.0.0" });
    fs.writeFileSync(
      path.join(root, "package-lock.json"),
      JSON.stringify({
        lockfileVersion: 3,
        packages: {
          "": {},
          "node_modules/a": { version: "1.0.0" },
          "node_modules/d": { version: "1.0.0", dev: true },
          "node_modules/t": { version: "1.0.0", dev: true },
        },
      }),
    );
    const r = scan(root);
    expect(r.lockfile).toMatchObject({ status: "used", lockPackages: 3, installedPackages: 3, matches: true });
    expect(r.packages.filter((p) => p.dev).map((p) => p.name).sort()).toEqual(["d", "t"]);
  });

  it("degrades gracefully on a malformed lockfile", () => {
    const root = tmpDir();
    writeProject(root, { name: "app", dependencies: { a: "1" } });
    writePackage(root, "node_modules/a", { name: "a", version: "1.0.0" });
    fs.writeFileSync(path.join(root, "package-lock.json"), "{not json");
    const r = scan(root);
    expect(r.lockfile.status).toBe("malformed");
    expect(r.packages).toHaveLength(1);
  });

  it("throws ScanError without package.json, node_modules, or with malformed package.json", () => {
    const empty = tmpDir();
    expect(() => scan(empty)).toThrow(ScanError);
    expect(() => scan(empty)).toThrow(/No package.json/);
    const noModules = tmpDir();
    writeProject(noModules, { name: "x" });
    expect(() => scan(noModules)).toThrow(/No node_modules/);
    const bad = tmpDir();
    fs.mkdirSync(path.join(bad, "node_modules"));
    fs.writeFileSync(path.join(bad, "package.json"), "{oops");
    expect(() => scan(bad)).toThrow(/Could not parse/);
  });
});
