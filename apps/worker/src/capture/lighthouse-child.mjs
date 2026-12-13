// @ts-check
// Runs Lighthouse in its own process and prints the result as JSON.
// Arguments: <url> <debugging port> <locale> <categories> <max wait for load, ms>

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
