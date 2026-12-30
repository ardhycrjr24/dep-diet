export interface PackageInfo {
  name: string;
  version: string;
  /** Path relative to the project root, with forward slashes. */
  path: string;
  /** On-disk size in bytes, excluding nested node_modules (those are separate packages). */
  bytes: number;
  /** Listed in the project's package.json (and installed at the top level). */
  direct: boolean;
  /** Only needed for development (devDependencies and what they pull in). */
  dev: boolean;
}

export type LockfileStatus = "none" | "used" | "malformed" | "unsupported";

export interface LockfileInfo {
  status: LockfileStatus;
  /** Number of installed packages listed in the lockfile (when used). */
  lockPackages?: number;
  installedPackages: number;
  /** True when the installed count is between the lockfile's non-optional and total counts. */
  matches?: boolean;
}

export interface ScanResult {
  project: { name: string; version: string; path: string };
  packages: PackageInfo[];
  lockfile: LockfileInfo;
}

export interface HeavyPackage extends PackageInfo {
  /** Fraction of the total size, 0 to 1. */
  share: number;
}

export interface DuplicateVersion {
  version: string;
  bytes: number;
  paths: string[];
}

export interface Duplicate {
  name: string;
  versions: DuplicateVersion[];
  /** Total of all copies minus the largest single copy. */
  wastedBytes: number;
}

export interface AlternativeOption {
  name: string;
  kind: "package" | "native";
  note: string;
}

export interface Alternative {
  package: string;
  alternatives: AlternativeOption[];
  reason: string;
  approxSavings?: string;
}

export interface AlternativeMatch extends Alternative {
  /** Combined size of every installed copy of the package. */
  bytes: number;
  versions: string[];
}

export interface Penalties {
  size: number;
  count: number;
  duplicates: number;
  alternatives: number;
}

export interface ScoreResult {
  score: number;
  grade: string;
  label: string;
  summary: string;
  penalties: Penalties;
}

export interface Analysis {
  project: { name: string; version: string };
  scope: "all" | "prod";
  totalBytes: number;
  packageCount: number;
  directCount: number;
  transitiveCount: number;
  heaviest: HeavyPackage[];
  duplicates: Duplicate[];
  wastedBytes: number;
  alternatives: AlternativeMatch[];
  lockfile: LockfileInfo;
  score: ScoreResult;
}
