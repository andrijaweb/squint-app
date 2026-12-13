import type { TestProject } from "vitest/node";
import { startFixtureServer } from "./fixture-server";

// One fixture server for the whole test run.
export default async function setup(project: TestProject) {
  const server = await startFixtureServer();
  project.provide("fixturesUrl", server.url);
  return () => server.close();
}
