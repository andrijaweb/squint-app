import { describe, expect, it } from "vitest";
import { auditUrlSchema, MAX_URL_LENGTH } from "./audit-input";

const parse = (value: string) => auditUrlSchema.safeParse(value);

describe("auditUrlSchema", () => {
  it("accepts http and https URLs and normalizes them", () => {
    expect(parse("https://Example.com").data).toBe("https://example.com/");
    expect(parse("http://example.com/pricing?x=1").data).toBe("http://example.com/pricing?x=1");
  });

  it("accepts localhost, which fixture pages use", () => {
    expect(parse("http://localhost:4000/low-contrast/").success).toBe(true);
  });

  it("defaults to https when the scheme is missing", () => {
    expect(parse("  example.com/about ").data).toBe("https://example.com/about");
  });

  it("rejects other schemes", () => {
    expect(parse("ftp://example.com").success).toBe(false);
    expect(parse("file:///etc/passwd").success).toBe(false);
    expect(parse("javascript:alert(1)").success).toBe(false);
  });

  it("rejects empty, malformed and too long input", () => {
    expect(parse("").success).toBe(false);
    expect(parse("   ").success).toBe(false);
    expect(parse("https://exa mple.com").success).toBe(false);
    expect(parse(`https://example.com/${"a".repeat(MAX_URL_LENGTH)}`).success).toBe(false);
  });
});
