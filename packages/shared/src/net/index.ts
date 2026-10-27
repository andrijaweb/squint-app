// Server-only checks against requests to internal addresses (SSRF). A separate entry point,
// `@squint/shared/net`, because it uses node:dns and must stay out of browser bundles.
export * from "./check-target";
export * from "./public-address";
