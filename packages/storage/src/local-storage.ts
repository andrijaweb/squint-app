import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertValidKey, contentTypeFor } from "./keys";
import type { StorageProvider, StoredFile } from "./storage-provider";

/** Stores files in a folder on the local disk. Web and worker must point to the same folder. */
export class LocalStorage implements StorageProvider {
  constructor(
    private readonly rootDir: string,
    /** Web route that serves files after checking access (apps/web/src/app/api/files). */
    private readonly readUrlPrefix = "/api/files",
  ) {}

  async put(key: string, data: Uint8Array): Promise<void> {
    const filePath = this.pathFor(key);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, data);
  }

  async get(key: string): Promise<StoredFile | null> {
    try {
      const data = await readFile(this.pathFor(key));
      return { data, contentType: contentTypeFor(key) };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    await rm(this.pathFor(key), { force: true });
  }

  getReadUrl(key: string): Promise<string> {
    assertValidKey(key);
    return Promise.resolve(`${this.readUrlPrefix}/${key}`);
  }

  private pathFor(key: string): string {
    assertValidKey(key);
    return path.join(this.rootDir, ...key.split("/"));
  }
}
