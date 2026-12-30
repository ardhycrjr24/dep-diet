import { existsSync, readdirSync, readFileSync, realpathSync, lstatSync, statSync } from "node:fs";
import path from "node:path";
import type { LockfileInfo, PackageInfo, ScanResult } from "./types.js";

export class ScanError extends Error {
  override name = "ScanError";
}

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

function stringKeys(v: unknown): string[] {
  return isObject(v) ? Object.keys(v) : [];
}

function isDir(p: string): boolean {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function readManifest(file: string): Json | undefined {
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, "utf8"));
    return isObject(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/** Scan a project's node_modules. Package.json contents are untrusted data. */
export function scan(projectPath: string): ScanResult {
  const root = path.resolve(projectPath);
  const manifestFile = path.join(root, "package.json");
  if (!existsSync(manifestFile)) throw new ScanError(`No package.json found in ${root}`);
  let manifest: unknown;
  try {
    manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
  } catch (e) {
    throw new ScanError(`Could not parse ${manifestFile}: ${(e as Error).message}`);
  }
  if (!isObject(manifest)) throw new ScanError(`${manifestFile} must contain a JSON object`);
  const modulesDir = path.join(root, "node_modules");
  if (!isDir(modulesDir)) throw new ScanError(`No node_modules found in ${root}. Run your package manager's install first.`);

  const prodDirect = new Set([...stringKeys(manifest.dependencies), ...stringKeys(manifest.optionalDependencies)]);
  const devDirect = new Set(stringKeys(manifest.devDependencies));
  const direct = new Set([...prodDirect, ...devDirect]);

  const byReal = new Map<string, PackageInfo>();
  const deps = new Map<PackageInfo, string[]>();
  const seenInodes = new Set<string>();
  let pnpm = false;

  const rel = (p: string) => path.relative(root, p).split(path.sep).join("/");

  function dirSize(pkgRoot: string): number {
    let total = 0;
    const stack = [pkgRoot];
    while (stack.length > 0) {
      const dir = stack.pop()!;
      let entries;
      try {
        entries = readdirSync(dir, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const e of entries) {
        const full = path.join(dir, e.name);
        // Symlinks are neither files nor directories here, so they are skipped.
        if (e.isDirectory()) {
          if (dir === pkgRoot && e.name === "node_modules") continue;
          stack.push(full);
        } else if (e.isFile()) {
          try {
            const st = lstatSync(full);
            if (st.ino !== 0) {
              const key = `${st.dev}:${st.ino}`;
              if (seenInodes.has(key)) continue;
              seenInodes.add(key);
            }
            total += st.size;
          } catch {
            /* unreadable file */
          }
        }
      }
    }
    return total;
  }

  function visitPackage(dir: string, entryName: string, top: boolean): void {
    let real: string;
    try {
      real = realpathSync(dir);
    } catch {
      return;
    }
    if (!isDir(real)) return;
    const existing = byReal.get(real);
    if (existing) {
      if (top && direct.has(entryName)) existing.direct = true;
      return;
    }
    const pkg = readManifest(path.join(real, "package.json")) ?? {};
    const info: PackageInfo = {
      name: typeof pkg.name === "string" && pkg.name ? pkg.name : entryName,
      version: typeof pkg.version === "string" && pkg.version ? pkg.version : "unknown",
      path: rel(dir),
      bytes: 0,
      direct: top && direct.has(entryName),
      dev: false,
    };
    byReal.set(real, info);
    info.bytes = dirSize(real);
    deps.set(info, [
      ...stringKeys(pkg.dependencies),
      ...stringKeys(pkg.optionalDependencies),
      ...stringKeys(pkg.peerDependencies),
    ]);
    walkModules(path.join(dir, "node_modules"), false);
  }

  function walkModules(dir: string, top: boolean): void {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of entries) {
      if (e.name === ".bin" || e.name === ".cache") continue;
      const full = path.join(dir, e.name);
      if (e.name === ".pnpm") {
        if (!top) continue;
        pnpm = true;
        walkModules(path.join(full, "node_modules"), false);
        for (const sub of readdirSync(full, { withFileTypes: true })) {
          if (sub.name !== "node_modules" && isDir(path.join(full, sub.name))) {
            walkModules(path.join(full, sub.name, "node_modules"), false);
          }
        }
        continue;
      }
      if (e.name.startsWith(".") || !isDir(full)) continue;
      if (e.name.startsWith("@")) {
        let scoped;
        try {
          scoped = readdirSync(full, { withFileTypes: true });
        } catch {
          continue;
        }
        scoped.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
        for (const s of scoped) visitPackage(path.join(full, s.name), `${e.name}/${s.name}`, top);
      } else {
        visitPackage(full, e.name, top);
      }
    }
  }

  walkModules(modulesDir, true);
  const packages = [...byReal.values()];

  const lockfile = applyLockfile(root, packages, pnpm);
  if (lockfile.status !== "used") markDevByReachability(packages, deps, prodDirect, pnpm);
  for (const p of packages) {
    if (p.direct && devDirect.has(p.name) && !prodDirect.has(p.name)) p.dev = true;
  }

  return {
    project: {
      name: typeof manifest.name === "string" ? manifest.name : path.basename(root),
      version: typeof manifest.version === "string" ? manifest.version : "0.0.0",
      path: root,
    },
    packages,
    lockfile,
  };
}

function applyLockfile(root: string, packages: PackageInfo[], pnpm: boolean): LockfileInfo {
  const installedPackages = packages.length;
  const file = ["package-lock.json", "npm-shrinkwrap.json"].map((f) => path.join(root, f)).find((f) => existsSync(f));
  if (!file) return { status: "none", installedPackages };
  let lock: unknown;
  try {
    lock = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return { status: "malformed", installedPackages };
  }
  if (!isObject(lock)) return { status: "malformed", installedPackages };
  if (!isObject(lock.packages)) {
    return { status: lock.lockfileVersion === 1 ? "unsupported" : "malformed", installedPackages };
  }
  const entries = lock.packages;
  let lockPackages = 0;
  let lockRequired = 0; // entries that are not optional (optional ones may be skipped on this platform)
  for (const [key, value] of Object.entries(entries)) {
    if (key !== "" && key.includes("node_modules/") && !(isObject(value) && value.link === true)) {
      lockPackages++;
      if (!(isObject(value) && value.optional === true)) lockRequired++;
    }
  }
  if (!pnpm) {
    for (const p of packages) {
      const entry = entries[p.path];
      if (isObject(entry)) p.dev = entry.dev === true;
    }
  }
  return { status: "used", lockPackages, installedPackages, matches: installedPackages >= lockRequired && installedPackages <= lockPackages };
}

function resolveDep(from: string, dep: string, byPath: Map<string, PackageInfo>): PackageInfo | undefined {
  let base = from;
  for (;;) {
    const found = byPath.get(base === "" ? `node_modules/${dep}` : `${base}/node_modules/${dep}`);
    if (found) return found;
    if (base === "") return undefined;
    const idx = base.lastIndexOf("/node_modules/");
    base = idx === -1 ? "" : base.slice(0, idx);
  }
}

/** Without a lockfile: a package is dev-only when no production dependency reaches it. */
function markDevByReachability(
  packages: PackageInfo[],
  deps: Map<PackageInfo, string[]>,
  prodDirect: Set<string>,
  pnpm: boolean,
): void {
  if (pnpm) return; // pnpm layouts do not follow node resolution paths; leave unknown as prod
  const byPath = new Map(packages.map((p) => [p.path, p]));
  const prod = new Set<PackageInfo>();
  const queue: PackageInfo[] = [];
  for (const name of prodDirect) {
    const p = byPath.get(`node_modules/${name}`);
    if (p && !prod.has(p)) {
      prod.add(p);
      queue.push(p);
    }
  }
  while (queue.length > 0) {
    const p = queue.pop()!;
    for (const d of deps.get(p) ?? []) {
      const found = resolveDep(p.path, d, byPath);
      if (found && !prod.has(found)) {
        prod.add(found);
        queue.push(found);
      }
    }
  }
  for (const p of packages) p.dev = !prod.has(p);
}
