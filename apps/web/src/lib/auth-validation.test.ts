import { describe, expect, it } from "vitest";
import { loginErrorCode, registerErrorCode } from "./auth-validation";
import { authErrorMessage, messages } from "./messages";

describe("loginErrorCode", () => {
  it("accepts an email and any non-empty password", () => {
    expect(loginErrorCode({ email: "ana@primer.rs", password: "kratka" })).toBeNull();
  });

  it.each(["", "ana", "ana@primer", "ana @primer.rs"])("rejects the email %j", (email) => {
    expect(loginErrorCode({ email, password: "lozinka123" })).toBe("INVALID_EMAIL");
  });

  it("asks for the password", () => {
    expect(loginErrorCode({ email: "ana@primer.rs", password: "" })).toBe("PASSWORD_REQUIRED");
  });
});

describe("registerErrorCode", () => {
  const valid = { name: "Ana", email: "ana@primer.rs", password: "lozinka1" };

  it("accepts a complete form", () => {
    expect(registerErrorCode(valid)).toBeNull();
  });

  it("asks for a name that is not just spaces", () => {
    expect(registerErrorCode({ ...valid, name: "  " })).toBe("NAME_REQUIRED");
  });

  it("rejects an invalid email", () => {
    expect(registerErrorCode({ ...valid, email: "ana@primer" })).toBe("INVALID_EMAIL");
  });

  it("needs at least 8 characters of password", () => {
    expect(registerErrorCode({ ...valid, password: "lozinka" })).toBe("PASSWORD_TOO_SHORT");
  });

  it("reports one problem at a time, in the order of the fields", () => {
    expect(registerErrorCode({ name: "", email: "", password: "" })).toBe("NAME_REQUIRED");
  });
});

describe("error codes have Serbian messages", () => {
  it.each(["INVALID_EMAIL", "PASSWORD_REQUIRED", "NAME_REQUIRED", "PASSWORD_TOO_SHORT"])(
    "%s",
    (code) => {
      expect(authErrorMessage(code)).not.toBe(messages.auth.errors.unknown);
    },
  );
});
