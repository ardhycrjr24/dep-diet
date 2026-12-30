import { afterEach, describe, expect, it } from "vitest";
import { analyze } from "../src/analyze.js";
import { formatHtml } from "../src/html.js";
import { formatReport, shouldUseColor } from "../src/report.js";
import { scan } from "../src/scan.js";
import { badgeUrl, formatShare } from "../src/share.js";
import { cleanup, tmpDir, writePackage, writeProject } from "./support/make-tree.js";

afterEach(cleanup);

function evil() {
  const root = tmpDir();
  writeProject(root, { name: "<img src=x onerror=alert(1)>", version: "1.0.0", dependencies: { moment: "2", "<script>alert(1)": "1" } });
  writePackage(root, "node_modules/moment", { name: "moment", version: "2.0.0" }, { "m.js": 5000 });
  writePackage(root, "node_modules/<script>alert(1)", { name: "<script>alert(1)", version: "\"><i id=pwn>" }, { "x.js": 3000 });
  writePackage(root, "node_modules/esc", { name: "\u001b[31mred|pipe", version: "1.0.0" }, { "x.js": 100 });
  writePackage(root, "node_modules/esc/node_modules/moment", { name: "moment", version: "1.0.0" }, { "m.js": 100 });
  return analyze(scan(root));
}

describe("report", () => {
  it("contains all sections", () => {
    const out = formatReport(evil());
    for (const s of ["Summary", "Total size", "Heaviest packages", "Duplicates", "Lighter alternatives", "Diet score:", "moment"]) expect(out).toContain(s);
    expect(out).toMatch(/#{3,}/);
  });

  it("has no ANSI escapes without color, even for hostile names", () => {
    expect(formatReport(evil(), { color: false })).not.toContain("\u001b");
  });

  it("adds ANSI escapes with color", () => {
    expect(formatReport(evil(), { color: true })).toContain("\u001b[");
  });

  it("decides on color from TTY, NO_COLOR and the flag", () => {
    expect(shouldUseColor(true, {})).toBe(true);
    expect(shouldUseColor(false, {})).toBe(false);
    expect(shouldUseColor(true, { NO_COLOR: "1" })).toBe(false);
    expect(shouldUseColor(true, {}, true)).toBe(false);
  });
});

describe("share", () => {
  it("has a badge, a table, and no repo url", () => {
    const a = evil();
    const out = formatShare(a);
    expect(out).toContain(badgeUrl(a.score.score));
    expect(out).toContain("https://img.shields.io/badge/dep%20diet-");
    expect(out).toContain("| Package | Size | Share |");
    expect(out).toContain("moment@2.0.0");
    expect(out).not.toMatch(/github\.com/);
    expect(out).not.toContain("\u001b");
    expect(out).toContain("red\\|pipe");
  });
});

describe("html", () => {
  it("is self-contained and escapes hostile names", () => {
    const html = formatHtml(evil());
    expect(html).not.toMatch(/(src|href)\s*=\s*["']?(https?:)?\/\//i);
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<i id=pwn>");
    expect(html).toContain("&lt;script&gt;alert(1)");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("\u001b");
    expect(html).toContain("moment");
    expect(html).toContain("<svg");
  });
});
