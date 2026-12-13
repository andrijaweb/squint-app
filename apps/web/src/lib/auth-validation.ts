// Checks in the browser before the request, so the user gets a Serbian message right away.
// The server checks everything again.

// Deliberately loose; Better Auth validates properly.
const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

// Better Auth's default
export const MIN_PASSWORD_LENGTH = 8;

export const INVITE_CODE_HEADER = "x-invite-code";

export function loginErrorCode(input: { email: string; password: string }): string | null {
  if (!EMAIL_PATTERN.test(input.email)) return "INVALID_EMAIL";
  // No length check on login: a short password is simply a wrong one.
  if (input.password === "") return "PASSWORD_REQUIRED";
  return null;
}

export function profileErrorCode(input: { name: string }): string | null {
  return input.name.trim() === "" ? "NAME_REQUIRED" : null;
}

export function passwordChangeErrorCode(input: {
  currentPassword: string;
  newPassword: string;
}): string | null {
  if (input.currentPassword === "") return "PASSWORD_REQUIRED";
  if (input.newPassword.length < MIN_PASSWORD_LENGTH) return "PASSWORD_TOO_SHORT";
  return null;
}

// `inviteCode` is given only when the form asks for one.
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
