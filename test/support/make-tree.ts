import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const made: string[] = [];

export function tmpDir(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "dep-diet-"));
  made.push(d);
  return d;
}

export function cleanup(): void {
  for (const d of made.splice(0)) fs.rmSync(d, { recursive: true, force: true });
}

export function writeProject(root: string, manifest: Record<string, unknown>): void {
  fs.mkdirSync(root, { recursive: true });
  fs.writeFileSync(path.join(root, "package.json"), JSON.stringify(manifest));
}

/**
 * Create an installed package at `<root>/<dir>` (for example "node_modules/a" or
 * "node_modules/a/node_modules/b"). `fileBytes` maps file names to exact sizes.
 * Returns the exact on-disk size of the package (package.json plus files).
 */
export function writePackage(
  root: string,
  dir: string,
  pkg: { name: string; version: string; dependencies?: Record<string, string> },
  fileBytes: Record<string, number> = {},
): number {
  const full = path.join(root, dir);
  fs.mkdirSync(full, { recursive: true });
  const json = JSON.stringify(pkg);
  fs.writeFileSync(path.join(full, "package.json"), json);
  let total = Buffer.byteLength(json);
  for (const [name, size] of Object.entries(fileBytes)) {
    const f = path.join(full, name);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, Buffer.alloc(size, 97));
    total += size;
  }
  return total;
}
