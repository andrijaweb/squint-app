export interface StoredFile {
  data: Buffer;
  contentType: string;
}

// Where screenshots and other audit files are kept. The database stores only the key.
export interface StorageProvider {
  put(key: string, data: Uint8Array): Promise<void>;
  get(key: string): Promise<StoredFile | null>;
  delete(key: string): Promise<void>;
  // Callers must check access first.
  getReadUrl(key: string): Promise<string>;
}
