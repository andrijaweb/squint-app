export interface StoredFile {
  data: Buffer;
  contentType: string;
}

/**
 * Where screenshots and other audit files are kept. The database stores only the key.
 * Keys look like `audits/<auditId>/<file>`; see `auditFileKey`.
 */
export interface StorageProvider {
  put(key: string, data: Uint8Array): Promise<void>;
  /** Returns null when no file exists under the key. */
  get(key: string): Promise<StoredFile | null>;
  /** Deleting a missing key is not an error. */
  delete(key: string): Promise<void>;
  /** URL the browser can load the file from. Callers must check access first. */
  getReadUrl(key: string): Promise<string>;
}
