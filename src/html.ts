import { formatBytes } from "./format.js";
import { escapeHtml as esc, sanitize } from "./text.js";
import type { Analysis } from "./types.js";

function hue(name: string): number {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

/** One self-contained HTML file: inline CSS and SVG, no scripts, no external assets. */
export function formatHtml(a: Analysis): string {
  const t = (s: string) => esc(sanitize(s));
  const max = a.heaviest[0]?.bytes ?? 0;
  const topBytes = a.heaviest.reduce((s, p) => s + p.bytes, 0);
  const otherBytes = Math.max(0, a.totalBytes - topBytes);

  const blocks = a.heaviest
    .filter((p) => p.bytes > 0)
    .map((p) => {
      const pct = (p.share * 100).toFixed(2);
      return `<div class="blk" style="flex:${pct} 1 ${pct}%;background:hsl(${hue(p.name)},55%,42%)" title="${t(p.name)}@${t(p.version)}: ${formatBytes(p.bytes)}"><span>${t(p.name)}</span><small>${formatBytes(p.bytes)}</small></div>`;
    });
  if (otherBytes > 0) {
    const pct = ((otherBytes / a.totalBytes) * 100).toFixed(2);
    blocks.push(`<div class="blk other" style="flex:${pct} 1 ${pct}%" title="Other packages: ${formatBytes(otherBytes)}"><span>other</span><small>${formatBytes(otherBytes)}</small></div>`);
  }

  const rowH = 26;
  const svgH = Math.max(1, a.heaviest.length) * rowH + 4;
  const bars = a.heaviest
    .map((p, i) => {
      const w = max > 0 ? Math.max(2, Math.round((p.bytes / max) * 420)) : 0;
      const y = i * rowH + 2;
      return `<text x="0" y="${y + 16}" class="lbl">${t(p.name)}</text><rect x="200" y="${y + 3}" width="${w}" height="16" fill="hsl(${hue(p.name)},55%,42%)"/><text x="${200 + w + 6}" y="${y + 16}" class="lbl">${formatBytes(p.bytes)}</text>`;
    })
    .join("");

  const dupRows = a.duplicates
    .map(
      (d) =>
        `<tr><td>${t(d.name)}</td><td>${d.versions.map((v) => `${t(v.version)} (${formatBytes(v.bytes)})`).join(", ")}</td><td class="n">${formatBytes(d.wastedBytes)}</td></tr>`,
    )
    .join("");
  const altRows = a.alternatives
    .map(
      (m) =>
        `<tr><td>${t(m.package)}</td><td class="n">${formatBytes(m.bytes)}</td><td>${m.alternatives.map((o) => t(o.name)).join(", ")}</td><td>${t(m.reason)}</td></tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>dep-diet: ${t(a.project.name)}</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;margin:2rem auto;max-width:960px;padding:0 1rem;color:#1b1f24}
h1{margin-bottom:0}h2{margin-top:2rem}.sub{color:#57606a}
.cards{display:flex;gap:1rem;flex-wrap:wrap}.card{border:1px solid #d0d7de;border-radius:8px;padding:.75rem 1rem;min-width:140px}
.card b{display:block;font-size:1.5rem}
.tree{display:flex;flex-wrap:wrap;gap:3px;min-height:160px}
.blk{box-sizing:border-box;min-width:90px;padding:6px;color:#fff;border-radius:4px;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between}
.blk.other{background:#6e7781}.blk small{opacity:.85}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #d0d7de;padding:4px 8px;text-align:left}.n{text-align:right}
.lbl{font:13px system-ui,sans-serif;fill:#1b1f24}
</style>
</head>
<body>
<h1>dep-diet</h1>
<p class="sub">${t(a.project.name)}@${t(a.project.version)} (${a.scope === "prod" ? "production only" : "all installed packages"})</p>
<div class="cards">
<div class="card"><b>${a.score.score}/100</b>diet score (${t(a.score.grade)}, ${t(a.score.label)})</div>
<div class="card"><b>${formatBytes(a.totalBytes)}</b>total size</div>
<div class="card"><b>${a.packageCount}</b>packages (${a.directCount} direct)</div>
<div class="card"><b>${formatBytes(a.wastedBytes)}</b>duplicate waste</div>
</div>
<h2>Size map</h2>
<div class="tree">${blocks.join("")}</div>
<h2>Heaviest packages</h2>
<svg width="720" height="${svgH}" role="img" aria-label="Bar chart of the heaviest packages">${bars}</svg>
<h2>Duplicates</h2>
${a.duplicates.length ? `<table><tr><th>Package</th><th>Versions</th><th class="n">Wasted</th></tr>${dupRows}</table>` : "<p>None found.</p>"}
<h2>Lighter alternatives</h2>
${a.alternatives.length ? `<table><tr><th>Package</th><th class="n">Size</th><th>Try</th><th>Why</th></tr>${altRows}</table>` : "<p>None suggested.</p>"}
<p class="sub">${t(a.score.summary)}</p>
</body>
</html>
`;
}
