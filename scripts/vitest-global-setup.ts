import type { TestProject } from "vitest/node";
import { startFixtureServer } from "./fixture-server";

// Starts one fixture server for the whole test run; tests read its URL with inject().
export default async function setup(project: TestProject) {
  const server = await startFixtureServer();
  project.provide("fixturesUrl", server.url);
  return () => server.close();
}
