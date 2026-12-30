# Contributing

Thanks for helping make dep-diet better.

## Setup

```sh
git clone https://github.com/ardhycrjr24/dep-diet.git
cd dep-diet
npm ci
npm run build
npm test
```

Node 22.12 or newer is required. Tests build temporary `node_modules` trees in your OS temp directory and never touch the network.

## Adding an alternative

1. Open `src/alternatives.ts` and add an entry to the `alternatives` array (`package`, `alternatives`, `reason`, optional `approxSavings`).
2. Use `kind: "native"` for built-ins and `kind: "package"` for other npm packages.
3. Only add claims you are confident are accurate. Keep notes short and neutral.
4. Run `npm test`. The map test checks that names are unique and entries are well formed.

## Adding a scoring factor

1. Add the penalty to `computeScore` in `src/score.ts` and to the `Penalties` type in `src/types.ts`. Cap it, and keep the total weights sensible.
2. Pass any new input from `src/analyze.ts`.
3. Update the formula table in `README.md` and the doc comment above `computeScore`.
4. Add tests in `test/score.test.ts` for the formula and monotonicity.

## Pull requests

Keep changes focused and use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`). Run `npm run build && npm test` before opening a pull request. Changes to `.github/workflows/` go through a pull request only.
