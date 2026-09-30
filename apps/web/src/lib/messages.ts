/**
 * All user-facing text, in Serbian (Latin script). Kept in one module so that an English
 * version can be added later without touching components.
 */
export const messages = {
  appName: "Squint",
  auth: {
    loginTitle: "Prijava",
    loginSubmit: "Prijavi se",
    registerTitle: "Registracija",
    registerSubmit: "Napravi nalog",
    name: "Ime",
    email: "E-pošta",
    password: "Lozinka",
    passwordHint: "Najmanje 8 znakova.",
    noAccount: "Nemate nalog?",
    goToRegister: "Registrujte se",
    hasAccount: "Već imate nalog?",
    goToLogin: "Prijavite se",
    logout: "Odjavi se",
    errors: {
      INVALID_EMAIL_OR_PASSWORD: "Pogrešna e-pošta ili lozinka.",
      USER_ALREADY_EXISTS: "Nalog sa ovom e-poštom već postoji.",
      USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Nalog sa ovom e-poštom već postoji.",
      PASSWORD_TOO_SHORT: "Lozinka mora imati najmanje 8 znakova.",
      PASSWORD_TOO_LONG: "Lozinka je predugačka.",
      INVALID_EMAIL: "E-pošta nije ispravna.",
      unknown: "Nešto nije u redu. Pokušajte ponovo.",
    },
  },
  dashboard: {
    title: "Pregled",
  },
} as const;

/** Maps a Better Auth error code to a Serbian message. */
export function authErrorMessage(code: string | undefined): string {
  const errors: Record<string, string> = messages.auth.errors;
  return (code && errors[code]) || messages.auth.errors.unknown;
}
