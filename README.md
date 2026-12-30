# dep-diet

[![CI](https://github.com/ardhycrjr24/dep-diet/actions/workflows/ci.yml/badge.svg)](https://github.com/ardhycrjr24/dep-diet/actions/workflows/ci.yml)
![license](https://img.shields.io/badge/license-MIT-blue)
![node](https://img.shields.io/badge/node-%3E%3D22.12-brightgreen)
![dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![built with TypeScript](https://img.shields.io/badge/built%20with-TypeScript-3178c6)

See what is bloating your `node_modules`. dep-diet measures installed package sizes, lists the heaviest packages, finds duplicated versions, suggests lighter alternatives from an offline map, and gives your project a 0-100 diet score. It has no runtime dependencies and makes no network calls.

## Why

`node_modules` grows quietly. Slow installs, large Docker images and big CI caches are usually caused by a handful of packages. dep-diet shows which ones, using the sizes actually on disk.

## Installation

No install needed:

```sh
npx dep-diet
```

Or install globally:

```sh
npm install -g dep-diet
```

Requires Node 22.12 or newer. Run it in a project where dependencies are already installed (`npm install`, `pnpm install` and similar layouts work, with or without a lockfile).

## Usage

```sh
dep-diet [path] [options]

dep-diet                      # the current project
dep-diet ../my-app --top 20   # another project, 20 heaviest packages
dep-diet --prod               # ignore dev-only packages
dep-diet --json               # machine readable
dep-diet --share              # markdown badge and table
dep-diet --html report.html   # standalone HTML report
dep-diet --fail-over 50MB     # exit code 2 when node_modules is bigger than 50 MB
```

### Flags

| Flag | Description |
| --- | --- |
| `[path]` | Project folder containing `package.json` and `node_modules` (default `.`) |
| `--top <n>` | Number of heaviest packages to list (default 10) |
| `--json` | Print the full analysis as JSON |
| `--share` | Print a compact markdown summary with a shields.io badge |
| `--html <file>` | Write a self-contained HTML report (can be combined with other output) |
| `--fail-over <size>` | Exit with code 2 if the total size exceeds `<size>` (`50MB`, `1.5GB`, `800kb` or plain bytes; units are 1024-based) |
| `--prod` | Ignore packages that are only needed for development |
| `--no-color` | Disable ANSI colors |
| `-h`, `--help` | Show help |
| `-v`, `--version` | Show the version |

`--json` and `--share` cannot be combined. Colors are used only when stdout is a terminal, `NO_COLOR` is unset and `--no-color` is not given.

### Example

Real output for a project with `moment`, `lodash` and `axios` installed:

```text
dep-diet report for demo-app@1.0.0
Scope: all installed packages

Summary
  Total size   8.8 MB
  Packages     31 (3 direct, 28 transitive)
  Duplicates   0 packages, 0 B wasted

Heaviest packages (top 5)
   1. moment@2.31.0       4.3 MB  ########################  48.9%
   2. axios@1.23.0        2.4 MB  #############...........  27.3%
   3. lodash@4.18.1       1.3 MB  ########................  15.4%
   4. mime-db@1.52.0      201 KB  #.......................   2.2%
   5. form-data@4.0.7    88.9 KB  #.......................   1.0%

Duplicates
  None found.

Lighter alternatives
  moment (4.3 MB)
    Try: dayjs, date-fns, Intl.DateTimeFormat (built-in)
    Moment is in maintenance mode and ships locales that add size.
  axios (2.4 MB)
    Try: fetch (built-in)
    Built-in fetch covers common HTTP calls.
  lodash (1.3 MB)
    Try: lodash-es, Array and Object built-ins (built-in)
    The full package is large when only a few helpers are used.
  debug (41.8 KB)
    Try: util.debuglog (built-in)
    Node has a built-in debug logger. debug offers more formatting options.
  ms (6.6 KB)
    Try: Inline arithmetic (built-in)
    Already tiny. Only worth removing if used once.

Diet score: 67/100 D (overweight): 8.8 MB across 31 packages, 0% duplicate waste.
```

### Exit codes and CI

| Code | Meaning |
| --- | --- |
| 0 | Success |
| 1 | Usage error, missing `package.json` or `node_modules`, or unreadable `package.json` |
| 2 | Total size is over `--fail-over` |

Use it as a size budget in CI:

```sh
npm ci
npx dep-diet --prod --fail-over 100MB
```

## How the score works

The score starts at 100 and subtracts four capped penalties. It is deterministic and rounded to a whole number between 0 and 100.

| Penalty | Formula | Maximum |
| --- | --- | --- |
| Size | `10 * log2(1 + totalMB / 10)` | 40 (reached at about 150 MB) |
| Package count | `5 * log2(1 + packages / 50)` | 20 (reached at about 750 packages) |
| Duplicate waste | `100 * wastedBytes / totalBytes` | 20 (reached at 20% waste) |
| Packages with a lighter alternative | `40 * alternativeBytes / totalBytes` | 20 (reached when 50% of bytes) |

`wastedBytes` is, for every package installed more than once, the total of all copies minus the largest one. `alternativeBytes` is the size of every installed package listed in the alternatives map.

Grades: A (90+, lean), B (80+, healthy), C (70+, getting heavy), D (60+, overweight), F (below 60, needs a serious diet).

## Sharing

`--share` prints markdown you can paste into a README or pull request. It contains a badge and a table of the five heaviest packages, and no repository URL:

````markdown
![dep diet 67/100](https://img.shields.io/badge/dep%20diet-67%2F100-orange)

**8.8 MB** across **31** packages (3 direct), 0 duplicated, grade D.

| Package | Size | Share |
| --- | ---: | ---: |
| moment@2.31.0 | 4.3 MB | 48.9% |
| axios@1.23.0 | 2.4 MB | 27.3% |
| lodash@4.18.1 | 1.3 MB | 15.4% |
| mime-db@1.52.0 | 201 KB | 2.2% |
| form-data@4.0.7 | 88.9 KB | 1.0% |
````

`--html <file>` writes one HTML file with inline CSS and SVG: summary cards, a treemap-style size map, a bar chart, duplicates and alternatives. It loads nothing from the network, contains no scripts, and escapes every package name and version.

`--json` prints the full analysis (totals, `heaviest`, `duplicates`, `alternatives`, `lockfile`, `score`).

## Adding an alternative

The map lives in one file, [`src/alternatives.ts`](src/alternatives.ts). Add an object to the `alternatives` array:

```ts
{
  package: "left-pad",
  alternatives: [{ name: "String.prototype.padStart", kind: "native", note: "built into JavaScript" }],
  reason: "Replaced by a language built-in.",
  approxSavings: "a few KB", // optional
},
```

`kind` is `"native"` for a built-in and `"package"` for another npm package. Only add claims you are confident are accurate.

## Limitations

The score of this project itself looks heavy. It has no runtime dependencies, but its dev dependencies (`typescript`, `vitest`) ship large native binaries that count toward `node_modules` size. Run `dep-diet --prod` to see the production-only result.

- Sizes are bytes of files on disk, not install, download or bundle size. Your bundler may include far less (or more) of a package.
- Nested `node_modules` are counted as separate packages. Symlinks are followed once per real path, and hardlinked files are counted once.
- Dev/prod detection uses `package-lock.json` when it is valid, and otherwise infers it from `package.json` dependency paths. For pnpm layouts only direct dev dependencies are marked as dev.
- The alternatives map is small and curated. A suggestion is a hint, not a guarantee that the replacement fits your use.
- Yarn Plug'n'Play (no `node_modules`) is not supported.

## Roadmap

Ideas, not implemented yet:

- Bundle-size aware estimates
- Comparing two runs to show what changed
- More alternatives and an easy way to load your own map

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Coding agents should read [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE)
