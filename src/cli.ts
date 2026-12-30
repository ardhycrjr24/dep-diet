#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { analyze } from "./analyze.js";
import { parseSize, formatBytes } from "./format.js";
import { formatHtml } from "./html.js";
import { formatReport, shouldUseColor } from "./report.js";
import { scan, ScanError } from "./scan.js";
import { formatShare } from "./share.js";

const HELP = `dep-diet: see what is bloating your node_modules

Usage:
  dep-diet [path] [options]

Options:
  --top <n>            Number of heaviest packages to list (default 10)
  --json               Print the analysis as JSON
  --share              Print a compact markdown summary with a badge
  --html <file>        Write a self-contained HTML report to <file>
  --fail-over <size>   Exit with code 2 if total size exceeds <size> (e.g. 50MB, 1.5GB)
  --prod               Ignore packages only needed for development
  --no-color           Disable ANSI colors
  -h, --help           Show this help
  -v, --version        Show the version

Exit codes: 0 ok, 1 usage or scan error, 2 size over --fail-over.
`;

function version(): string {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  return pkg.version;
}

function fail(message: string): never {
  process.stderr.write(`dep-diet: ${message}\n`);
  process.exit(1);
}

function main(argv: string[]): void {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        top: { type: "string" },
        json: { type: "boolean" },
        share: { type: "boolean" },
        html: { type: "string" },
        "fail-over": { type: "string" },
        prod: { type: "boolean" },
        "no-color": { type: "boolean" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean", short: "v" },
      },
    });
  } catch (e) {
    return fail(`${(e as Error).message}. Run dep-diet --help for usage.`);
  }
  const { values, positionals } = parsed;
  if (values.help) {
    process.stdout.write(HELP);
    return;
  }
  if (values.version) {
    process.stdout.write(`${version()}\n`);
    return;
  }
  if (positionals.length > 1) return fail("expected at most one path");
  if (values.json && values.share) return fail("--json and --share cannot be used together");

  let top = 10;
  if (values.top !== undefined) {
    if (!/^\d+$/.test(values.top) || Number(values.top) < 1) return fail(`--top must be a positive integer, got "${values.top}"`);
    top = Number(values.top);
  }
  let limit: number | undefined;
  if (values["fail-over"] !== undefined) {
    try {
      limit = parseSize(values["fail-over"]);
    } catch (e) {
      return fail((e as Error).message);
    }
  }
  if (values.html !== undefined && values.html === "") return fail("--html needs a file path");

  let analysis;
  try {
    analysis = analyze(scan(positionals[0] ?? "."), { top, prod: values.prod });
  } catch (e) {
    if (e instanceof ScanError) return fail(e.message);
    throw e;
  }

  if (values.html !== undefined) {
    try {
      writeFileSync(values.html, formatHtml(analysis));
    } catch (e) {
      return fail(`could not write ${values.html}: ${(e as Error).message}`);
    }
    process.stderr.write(`Wrote ${values.html}\n`);
  }

  if (values.json) process.stdout.write(JSON.stringify(analysis, null, 2) + "\n");
  else if (values.share) process.stdout.write(formatShare(analysis));
  else process.stdout.write(formatReport(analysis, { color: shouldUseColor(process.stdout.isTTY === true, process.env, values["no-color"]) }));

  if (limit !== undefined && analysis.totalBytes > limit) {
    process.stderr.write(`dep-diet: total size ${formatBytes(analysis.totalBytes)} exceeds --fail-over ${formatBytes(limit)}\n`);
    process.exitCode = 2;
  }
}

main(process.argv.slice(2));
