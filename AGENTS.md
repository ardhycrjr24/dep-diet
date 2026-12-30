# AGENTS.md

Instructions for coding agents working on dep-diet. Humans should read [CONTRIBUTING.md](CONTRIBUTING.md) too.

## Project overview

dep-diet is a CLI and library that analyzes a Node project's `node_modules`: total and per-package sizes, heaviest packages, duplicated versions, lighter alternatives from an offline map, and a 0-100 diet score. Output can be a terminal report, JSON, shareable markdown, or a standalone HTML file.

- Language: TypeScript (strict, ESM, `module: NodeNext`)
- Runtime: Node >= 22.12
- Tests: Vitest
- Runtime dependencies: none (only `typescript`, `vitest`, `@types/node` as dev dependencies)

## Setup and commands

```sh
npm ci              # install
npm run build       # tsc -> dist/, then chmod +x dist/cli.js
npm test            # vitest run (no network needed)
```

Run the CLI locally after building:

```sh
node dist/cli.js .                       # this project
node dist/cli.js <path> --json --top 5
node dist/cli.js <path> --share
node dist/cli.js <path> --html out.html
node dist/cli.js <path> --fail-over 50MB
```

Exit codes: `0` ok, `1` usage or scan error, `2` total size over `--fail-over`.

## Project structure

```
src/
  cli.ts            CLI entry (arg parsing with util.parseArgs, exit codes)
  index.ts          Library exports
  scan.ts           scan(): reads package.json, walks node_modules, sizes, lockfile, dev/prod
  analyze.ts        analyze(): totals, heaviest, duplicates, alternative matches, score
  score.ts          computeScore (documented formula) and gradeFor
  alternatives.ts   The offline alternatives map (one typed array)
  format.ts         formatBytes, parseSize
  report.ts         Terminal report and color decision
  share.ts          Markdown badge and table
  html.ts           Standalone HTML report
  text.ts           sanitize, escapeHtml, mdCell, scoreColor
  types.ts          Shared types
test/
  scan.test.ts analyze.test.ts score.test.ts output.test.ts cli.test.ts
  support/make-tree.ts   Builds temporary fixture trees
```

Tests create fixtures programmatically in temp directories with `test/support/make-tree.ts`. `test/cli.test.ts` builds the project and spawns `node dist/cli.js`.

## Adding an alternative

Add an object to the `alternatives` array in `src/alternatives.ts` (see the comment at the top of that file). Only add claims you are sure about.

## Adding a scoring factor

1. Add a capped penalty in `computeScore` (`src/score.ts`) and a field in `Penalties` (`src/types.ts`).
2. Feed its input from `src/analyze.ts`.
3. Update the formula in the `computeScore` comment and in `README.md`.
4. Test the formula and monotonicity in `test/score.test.ts`.

## Code conventions

- Strict TypeScript. No `any` unless unavoidable and commented.
- ESM with NodeNext: relative imports use the `.js` extension.
- Do not add runtime dependencies. Use Node built-ins.
- Tests must not need network. Each test should fail if the code it covers is reverted.
- Keep changes focused. Do not edit `dist/` or `package-lock.json` by hand.
- No em dashes in docs.

## Workflow rules

- Work on a branch and open a pull request. Never push directly to `main`.
- Changes under `.github/workflows/` go through a PR only, never directly to `main`.
- CI lives in `.github/workflows/ci.yml` and is added through a pull request. It is not on `main` until that PR is merged.
- Use Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`.
- Run `npm run build` and `npm test` before every commit. Do not commit with failures.
- Never commit `node_modules/` or `dist/`.

## Security rules

- Never print, log or commit tokens or secrets. Never dump the environment into output.
- Treat `package.json` contents (names, versions, dependency keys) as untrusted data. Never execute them.
- Escape all package data in HTML output (`escapeHtml`), strip control characters in terminal and markdown output (`sanitize`, `mdCell`).
- The HTML report must stay self-contained: no scripts and no external assets.
