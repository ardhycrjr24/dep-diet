import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { cleanup, tmpDir, writePackage, writeProject } from "./support/make-tree.js";

const root = path.join(import.meta.dirname, "..");
const cli = path.join(root, "dist", "cli.js");
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });

beforeAll(() => {
  const b = spawnSync("npm", ["run", "build"], { cwd: root, encoding: "utf8", shell: process.platform === "win32" });
  if (b.status !== 0) throw new Error(b.stdout + b.stderr);
}, 60000);
afterEach(cleanup);

function fixture(): string {
  const dir = tmpDir();
  writeProject(dir, { name: "demo", version: "1.0.0", dependencies: { moment: "2" } });
  writePackage(dir, "node_modules/moment", { name: "moment", version: "2.0.0" }, { "m.js": 20000 });
  writePackage(dir, "node_modules/moment/node_modules/ms", { name: "ms", version: "2.0.0" }, { "m.js": 2000 });
  return dir;
}

describe("cli", () => {
  it("prints a report and exits 0", () => {
    const r = run(fixture());
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("dep-diet report for demo@1.0.0");
    expect(r.stdout).toContain("Diet score:");
    expect(r.stdout).toContain("moment");
    expect(r.stdout).not.toContain("\u001b");
  });

  it("prints no ANSI escapes when piped, even without NO_COLOR", () => {
    const env = { ...process.env };
    delete env.NO_COLOR;
    const r = spawnSync(process.execPath, [cli, fixture()], { encoding: "utf8", env });
    expect(r.stdout).not.toContain("\u001b");
  });

  it("prints valid json with the expected shape", () => {
    const j = JSON.parse(run(fixture(), "--json").stdout);
    expect(j.packageCount).toBe(2);
    expect(j.directCount).toBe(1);
    expect(j.heaviest[0].name).toBe("moment");
    expect(typeof j.score.score).toBe("number");
    expect(Array.isArray(j.duplicates)).toBe(true);
  });

  it("respects --top", () => {
    expect(JSON.parse(run(fixture(), "--json", "--top", "1").stdout).heaviest).toHaveLength(1);
  });

  it("prints share markdown", () => {
    const out = run(fixture(), "--share").stdout;
    expect(out).toContain("img.shields.io/badge/dep%20diet-");
    expect(out).toContain("| Package | Size | Share |");
  });

  it("writes a self-contained html file", () => {
    const out = path.join(tmpDir(), "out.html");
    const r = run(fixture(), "--html", out);
    expect(r.status).toBe(0);
    const html = fs.readFileSync(out, "utf8");
    expect(html).toContain("<!doctype html>");
    expect(html).not.toMatch(/(src|href)\s*=\s*["']?(https?:)?\/\//i);
  });

  it("exits 2 when over --fail-over and 0 when under", () => {
    const dir = fixture();
    expect(run(dir, "--fail-over", "1KB").status).toBe(2);
    expect(run(dir, "--fail-over", "1MB").status).toBe(0);
    expect(run(dir, "--fail-over", "1KB").stderr).toContain("exceeds --fail-over");
  });

  it("exits 1 on usage and scan errors", () => {
    const dir = fixture();
    expect(run("--bogus").status).toBe(1);
    expect(run(dir, "--top", "0").status).toBe(1);
    expect(run(dir, "--top", "abc").status).toBe(1);
    expect(run(dir, "--fail-over", "abc").status).toBe(1);
    expect(run(dir, "--json", "--share").status).toBe(1);
    expect(run(dir, "extra").status).toBe(1);
    expect(run(tmpDir()).status).toBe(1);
    expect(run(tmpDir()).stderr).toContain("No package.json");
  });

  it("shows help and version", () => {
    expect(run("--help").stdout).toContain("Usage:");
    expect(run("--version").stdout.trim()).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
