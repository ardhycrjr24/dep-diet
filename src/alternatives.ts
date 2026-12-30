import type { Alternative } from "./types.js";

export type { Alternative };

// Curated, offline map of heavy or outdated packages to lighter options.
//
// To add an entry, append an object to the `alternatives` array below:
//   - package:       exact npm package name that may be installed
//   - alternatives:  one or more options. kind "native" means a Node.js or
//                    platform built-in, kind "package" means another npm package
//   - reason:        one short, neutral sentence
//   - approxSavings: optional, short and honest (for example "about 4 MB installed")
// Only add claims you are confident are accurate. Keep notes short.

export const alternatives: Alternative[] = [
  {
    package: "moment",
    alternatives: [
      { name: "dayjs", kind: "package", note: "small, similar API" },
      { name: "date-fns", kind: "package", note: "modular functions" },
      { name: "Intl.DateTimeFormat", kind: "native", note: "built-in date formatting" },
    ],
    reason: "Moment is in maintenance mode and ships locales that add size.",
  },
  {
    package: "lodash",
    alternatives: [
      { name: "lodash-es", kind: "package", note: "same helpers as ES modules, tree-shakable" },
      { name: "Array and Object built-ins", kind: "native", note: "cover many common helpers" },
    ],
    reason: "The full package is large when only a few helpers are used.",
  },
  {
    package: "request",
    alternatives: [{ name: "fetch", kind: "native", note: "global in Node 18+" }],
    reason: "request is deprecated.",
  },
  {
    package: "axios",
    alternatives: [{ name: "fetch", kind: "native", note: "global in Node 18+" }],
    reason: "Built-in fetch covers common HTTP calls.",
  },
  {
    package: "node-fetch",
    alternatives: [{ name: "fetch", kind: "native", note: "global in Node 18+" }],
    reason: "Node ships a global fetch.",
  },
  {
    package: "isomorphic-fetch",
    alternatives: [{ name: "fetch", kind: "native", note: "global in Node 18+" }],
    reason: "Node ships a global fetch.",
  },
  {
    package: "cross-fetch",
    alternatives: [{ name: "fetch", kind: "native", note: "global in Node 18+" }],
    reason: "Node ships a global fetch.",
  },
  {
    package: "chalk",
    alternatives: [
      { name: "util.styleText", kind: "native", note: "built into recent Node versions" },
      { name: "picocolors", kind: "package", note: "tiny, no dependencies" },
    ],
    reason: "Terminal colors can be done with a built-in or a tiny package.",
  },
  {
    package: "colors",
    alternatives: [
      { name: "util.styleText", kind: "native", note: "built into recent Node versions" },
      { name: "picocolors", kind: "package", note: "tiny, no dependencies" },
    ],
    reason: "Terminal colors can be done with a built-in or a tiny package.",
  },
  {
    package: "uuid",
    alternatives: [{ name: "crypto.randomUUID", kind: "native", note: "built-in v4 UUIDs" }],
    reason: "Only needed for other UUID versions.",
  },
  {
    package: "rimraf",
    alternatives: [{ name: "fs.rm", kind: "native", note: "use { recursive: true, force: true }" }],
    reason: "Node can remove directory trees itself.",
  },
  {
    package: "del",
    alternatives: [{ name: "fs.rm", kind: "native", note: "use { recursive: true, force: true }" }],
    reason: "Node can remove files and directory trees itself.",
  },
  {
    package: "mkdirp",
    alternatives: [{ name: "fs.mkdir", kind: "native", note: "use { recursive: true }" }],
    reason: "Node can create nested directories itself.",
  },
  {
    package: "left-pad",
    alternatives: [{ name: "String.prototype.padStart", kind: "native", note: "built into JavaScript" }],
    reason: "Replaced by a language built-in.",
  },
  {
    package: "underscore",
    alternatives: [{ name: "Array and Object built-ins", kind: "native", note: "cover many common helpers" }],
    reason: "Many helpers now exist natively.",
  },
  {
    package: "bluebird",
    alternatives: [{ name: "Promise and async/await", kind: "native", note: "built into JavaScript" }],
    reason: "Native promises cover most uses.",
  },
  {
    package: "glob",
    alternatives: [
      { name: "fs.glob", kind: "native", note: "added in Node 22" },
      { name: "tinyglobby", kind: "package", note: "smaller glob library" },
    ],
    reason: "Node has a built-in glob.",
  },
  {
    package: "fs-extra",
    alternatives: [{ name: "node:fs/promises", kind: "native", note: "has cp, rm and mkdir with recursive support" }],
    reason: "Most helpers now exist in the built-in fs module.",
  },
  {
    package: "commander",
    alternatives: [{ name: "util.parseArgs", kind: "native", note: "built-in argument parser" }],
    reason: "Simple CLIs can use the built-in parser. Larger CLIs may still prefer commander.",
  },
  {
    package: "yargs",
    alternatives: [{ name: "util.parseArgs", kind: "native", note: "built-in argument parser" }],
    reason: "Simple CLIs can use the built-in parser.",
  },
  {
    package: "minimist",
    alternatives: [{ name: "util.parseArgs", kind: "native", note: "built-in argument parser" }],
    reason: "Node has a built-in argument parser.",
  },
  {
    package: "dotenv",
    alternatives: [
      { name: "node --env-file", kind: "native", note: "loads a .env file at startup" },
      { name: "process.loadEnvFile", kind: "native", note: "loads a .env file from code" },
    ],
    reason: "Recent Node versions load .env files natively.",
  },
  {
    package: "body-parser",
    alternatives: [{ name: "express.json() and express.urlencoded()", kind: "native", note: "built into Express 4.16+" }],
    reason: "Express includes the same parsers.",
  },
  {
    package: "debug",
    alternatives: [{ name: "util.debuglog", kind: "native", note: "enabled with NODE_DEBUG" }],
    reason: "Node has a built-in debug logger. debug offers more formatting options.",
  },
  {
    package: "core-js",
    alternatives: [{ name: "Native language features", kind: "native", note: "polyfills are unneeded for modern targets" }],
    reason: "Polyfills add size when targets already support the features.",
  },
  {
    package: "jquery",
    alternatives: [{ name: "DOM APIs", kind: "native", note: "querySelector, fetch and classList cover common uses" }],
    reason: "Browser APIs cover many common uses.",
  },
  {
    package: "classnames",
    alternatives: [{ name: "clsx", kind: "package", note: "smaller, similar API" }],
    reason: "clsx offers the same core feature in less code.",
  },
  {
    package: "ms",
    alternatives: [{ name: "Inline arithmetic", kind: "native", note: "for one or two conversions" }],
    reason: "Already tiny. Only worth removing if used once.",
  },
  {
    package: "mime",
    alternatives: [{ name: "mrmime", kind: "package", note: "small lookup table" }],
    reason: "Only needed when you must map file extensions to MIME types.",
  },
  {
    package: "querystring",
    alternatives: [{ name: "URLSearchParams", kind: "native", note: "global in Node and browsers" }],
    reason: "URLSearchParams is the modern replacement.",
  },
];

const byName = new Map(alternatives.map((a) => [a.package, a]));

export function findAlternative(name: string): Alternative | undefined {
  return byName.get(name);
}
