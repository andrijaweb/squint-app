import { z } from "zod";

export const MAX_URL_LENGTH = 2048;

const hasScheme = (value: string) => /^[a-z][a-z\d+.-]*:\/\//i.test(value);

// URL of the page to audit. Only http and https; a missing scheme defaults to https.
// Internal addresses are refused later, in @squint/shared/net.
export const auditUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_URL_LENGTH)
  .transform((value) => (hasScheme(value) ? value : `https://${value}`))
  .pipe(z.url({ protocol: z.regexes.httpProtocol, hostname: z.regexes.hostname, normalize: true }));

export const createAuditInputSchema = z.object({
  url: auditUrlSchema,
});
export type CreateAuditInput = z.infer<typeof createAuditInputSchema>;
