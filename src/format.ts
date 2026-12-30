const UNITS = ["B", "KB", "MB", "GB", "TB"];

/** Format a byte count with binary units (1 KB = 1024 B). */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  if (unit === 0) return `${Math.round(value)} B`;
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${UNITS[unit]}`;
}

const MULTIPLIERS: Record<string, number> = {
  "": 1,
  b: 1,
  k: 1024,
  kb: 1024,
  m: 1024 ** 2,
  mb: 1024 ** 2,
  g: 1024 ** 3,
  gb: 1024 ** 3,
};

/** Parse "50MB", "1.5GB", "800kb" or a plain byte count. Throws on invalid input. */
export function parseSize(input: string): number {
  const match = /^\s*(\d+(?:\.\d+)?)\s*([a-z]*)\s*$/i.exec(input);
  const mult = match ? MULTIPLIERS[match[2]!.toLowerCase()] : undefined;
  if (!match || mult === undefined) {
    throw new Error(`Invalid size "${input}". Use a number with an optional unit, for example 50MB, 1.5GB or 800kb.`);
  }
  return Math.floor(Number(match[1]) * mult);
}
