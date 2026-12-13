import path from "node:path";

// Each segment starts with a letter or digit, so ".." and absolute paths are impossible.
// This keeps LocalStorage inside its folder.
const KEY_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]*(\/[a-zA-Z0-9][a-zA-Z0-9._-]*)*$/;
const AUDIT_KEY_PATTERN = /^audits\/([0-9a-f-]{36})\//;

export function assertValidKey(key: string): void {
  if (!KEY_PATTERN.test(key)) {
    throw new Error(`Invalid storage key: ${JSON.stringify(key)}`);
  }
}

// e.g. `audits/<id>/screenshots/1440.png`
export function auditFileKey(auditId: string, fileName: string): string {
  const key = `audits/${auditId}/${fileName}`;
  assertValidKey(key);
  return key;
}

// Used by the web app to check access.
export function auditIdFromKey(key: string): string | null {
  return AUDIT_KEY_PATTERN.exec(key)?.[1] ?? null;
}

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
};

export function contentTypeFor(key: string): string {
  return CONTENT_TYPES[path.extname(key).toLowerCase()] ?? "application/octet-stream";
}
