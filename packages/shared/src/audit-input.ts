import { z } from "zod";

export const MAX_URL_LENGTH = 2048;

const hasScheme = (value: string) => /^[a-z][a-z\d+.-]*:\/\//i.test(value);

/**
 * URL of the page to audit. Only http and https are accepted; a missing scheme defaults
 * to https. Hostnames like `localhost` are allowed on purpose, because fixture pages are
 * served locally; unless ALLOW_PRIVATE_URLS is set, web and worker refuse internal addresses
 * after this check (`@squint/shared/net`). The value is normalized (e.g. lowercase host) so
 * repeated runs of the same page store the same string.
 */
export const auditUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_URL_LENGTH)
  .transform((value) => (hasScheme(value) ? value : `https://${value}`))
  .pipe(z.url({ protocol: z.regexes.httpProtocol, hostname: z.regexes.hostname, normalize: true }));

/** Body of `POST /api/audits`. */
export const createAuditInputSchema = z.object({
  url: auditUrlSchema,
});
export type CreateAuditInput = z.infer<typeof createAuditInputSchema>;
