// @ts-check
// Runs Lighthouse in its own Node process and prints the result (LHR) as JSON on stdout.
// Started by lighthouse.ts; see the comment there for why it is a separate process.
// Arguments: <url> <debugging port> <locale> <comma-separated categories> <max wait for load, ms>

import lighthouse from "lighthouse";

const [url = "", port = "", locale = "en-US", categories = "", maxWaitForLoad = "45000"] =
  process.argv.slice(2);

const result = await lighthouse(url, {
  port: Number(port),
  output: "json",
  logLevel: "error",
  locale: /** @type {import("lighthouse").Flags["locale"]} */ (locale),
  onlyCategories: categories.split(","),
  maxWaitForLoad: Number(maxWaitForLoad),
});
if (!result) throw new Error("Lighthouse returned no result");

process.stdout.write(JSON.stringify(result.lhr));
