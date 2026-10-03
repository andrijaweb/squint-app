// `pnpm fixtures:serve`: serves fixture pages at http://127.0.0.1:4000/<fixture>/

import { FIXTURES_DIR, startFixtureServer } from "./fixture-server";

const server = await startFixtureServer(4000);
console.log(`Serving fixtures from ${FIXTURES_DIR} at ${server.url}/`);
