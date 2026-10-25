/**
 * Checks done in the browser before the login or register request, so the user gets a
 * Serbian message at once instead of the browser's own validation bubbles (which follow the
 * browser's language). The server checks everything again. Each function returns an error
 * code for authErrorMessage(), or null when the form can be sent.
 */

// Deliberately loose: something@something.something. Better Auth validates properly.
const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/** Better Auth's default minPasswordLength (lib/auth.ts does not change it). */
export const MIN_PASSWORD_LENGTH = 8;

/** Header the register form sends the invite code in (checked in lib/auth.ts). */
export const INVITE_CODE_HEADER = "x-invite-code";

export function loginErrorCode(input: { email: string; password: string }): string | null {
  if (!EMAIL_PATTERN.test(input.email)) return "INVALID_EMAIL";
  // No length check here: that is a rule for new passwords. On login, a short password is
  // simply a wrong one, and the server says so.
  if (input.password === "") return "PASSWORD_REQUIRED";
  return null;
}

/** Settings: the new name. */
export function profileErrorCode(input: { name: string }): string | null {
  return input.name.trim() === "" ? "NAME_REQUIRED" : null;
}

/** Settings: the current password is checked by the server; the new one follows the rules. */
export function passwordChangeErrorCode(input: {
  currentPassword: string;
  newPassword: string;
}): string | null {
  if (input.currentPassword === "") return "PASSWORD_REQUIRED";
  if (input.newPassword.length < MIN_PASSWORD_LENGTH) return "PASSWORD_TOO_SHORT";
  return null;
}

/** `inviteCode` is given only when the form asks for one (SIGNUP_INVITE_CODE is set). */
export function registerErrorCode(input: {
  name: string;
  email: string;
  password: string;
  inviteCode?: string;
}): string | null {
  if (input.name.trim() === "") return "NAME_REQUIRED";
  if (!EMAIL_PATTERN.test(input.email)) return "INVALID_EMAIL";
  if (input.password.length < MIN_PASSWORD_LENGTH) return "PASSWORD_TOO_SHORT";
  if (input.inviteCode !== undefined && input.inviteCode.trim() === "") {
    return "INVITE_CODE_REQUIRED";
  }
  return null;
}
