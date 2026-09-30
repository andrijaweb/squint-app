import { existsSync } from "node:fs";
import path from "node:path";
import { LocalStorage } from "./local-storage";
import type { StorageProvider } from "./storage-provider";

export const STORAGE_DRIVERS = ["local"] as const;
export type StorageDriver = (typeof STORAGE_DRIVERS)[number];

export interface StorageConfig {
  driver: StorageDriver;
  /** STORAGE_LOCAL_DIR; a relative path is resolved from the repository root. */
  localDir: string;
}

export function createStorage(config: StorageConfig): StorageProvider {
  switch (config.driver) {
    case "local":
      return new LocalStorage(path.resolve(findRepoRoot(), config.localDir));
  }
}

/**
 * Web runs from apps/web and the worker from apps/worker, so a relative path must not
 * depend on the current directory. Walk up to the folder with pnpm-workspace.yaml; if
 * there is none (e.g. a production image), fall back to the current directory.
 */
function findRepoRoot(): string {
  let dir = process.cwd();
  while (!existsSync(path.join(dir, "pnpm-workspace.yaml"))) {
    const parent = path.dirname(dir);
    if (parent === dir) return process.cwd();
    dir = parent;
  }
  return dir;
}
