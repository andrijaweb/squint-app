import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { auditFileKey, auditIdFromKey } from "./keys";
import { LocalStorage } from "./local-storage";

const AUDIT_ID = "1c7a2d3f-6b5e-4d4c-8f9a-2b3c4d5e6f70";

describe("LocalStorage", () => {
  let dir: string;
  let storage: LocalStorage;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "squint-storage-"));
    storage = new LocalStorage(dir);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("stores and reads back a file with its content type", async () => {
    const key = auditFileKey(AUDIT_ID, "screenshots/1440.png");
    await storage.put(key, Buffer.from("png-bytes"));

    const file = await storage.get(key);
    expect(file?.data.toString()).toBe("png-bytes");
    expect(file?.contentType).toBe("image/png");
  });

  it("returns null for a missing file and deletes idempotently", async () => {
    const key = auditFileKey(AUDIT_ID, "lighthouse/report.json");
    expect(await storage.get(key)).toBeNull();

    await storage.put(key, Buffer.from("{}"));
    await storage.delete(key);
    await storage.delete(key);
    expect(await storage.get(key)).toBeNull();
  });

  it("builds a read URL that points to the web file route", async () => {
    const key = auditFileKey(AUDIT_ID, "lighthouse/report.json");
    expect(await storage.getReadUrl(key)).toBe(
      `/api/files/audits/${AUDIT_ID}/lighthouse/report.json`,
    );
  });

  it("rejects keys that could escape the storage folder", async () => {
    for (const key of [
      "../secret.txt",
      "audits/../../x",
      "/etc/passwd",
      "a\b",
      "a//b",
      ".env",
      "",
    ]) {
      await expect(storage.put(key, Buffer.from("x"))).rejects.toThrow("Invalid storage key");
    }
  });
});

describe("auditIdFromKey", () => {
  it("extracts the audit ID from an audit file key", () => {
    expect(auditIdFromKey(`audits/${AUDIT_ID}/lighthouse/report.json`)).toBe(AUDIT_ID);
  });

  it("returns null for keys outside an audit", () => {
    expect(auditIdFromKey("other/file.txt")).toBeNull();
    expect(auditIdFromKey(`audits/${AUDIT_ID}`)).toBeNull();
  });
});
