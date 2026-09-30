import path from "node:path";

// Each segment starts with a letter or digit, so ".." and hidden files are impossible,
// and there are no backslashes or leading slashes. This is what keeps LocalStorage from
// ever reading or writing outside its folder.
const KEY_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]*(\/[a-zA-Z0-9][a-zA-Z0-9._-]*)*$/;
const AUDIT_KEY_PATTERN = /^audits\/([0-9a-f-]{36})\//;

export function assertValidKey(key: string): void {
  if (!KEY_PATTERN.test(key)) {
    throw new Error(`Invalid storage key: ${JSON.stringify(key)}`);
  }
}

/** Key for a file that belongs to an audit, e.g. `audits/<id>/screenshots/1440.png`. */
export function auditFileKey(auditId: string, fileName: string): string {
  const key = `audits/${auditId}/${fileName}`;
  assertValidKey(key);
  return key;
}

/** The audit a key belongs to, used by the web app to check access. Null if none. */
export function auditIdFromKey(key: string): string | null {
  return AUDIT_KEY_PATTERN.exec(key)?.[1] ?? null;
}

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
};

export function contentTypeFor(key: string): string {
  return CONTENT_TYPES[path.extname(key).toLowerCase()] ?? "application/octet-stream";
}
