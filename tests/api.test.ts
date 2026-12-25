import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "../app/api/requests/route";
import { GET as getAgents } from "../app/api/agents/route";
import { POST as runAssignments } from "../app/api/assignments/run/route";

let directory: string;
const previousPath = process.env.OPS_DB_PATH;

beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), "ops-api-test-"));
  process.env.OPS_DB_PATH = path.join(directory, "test.sqlite");
});
afterEach(() => {
  if (previousPath === undefined) delete process.env.OPS_DB_PATH;
  else process.env.OPS_DB_PATH = previousPath;
  fs.rmSync(directory, { recursive: true, force: true });
});

function post(body: string) {
  return POST(new Request("http://localhost/api/requests", { method: "POST", body }));
}

describe("API responses", () => {
  it("leaves a fresh database unassigned when the page data endpoints are loaded repeatedly", async () => {
    const agents = await (await getAgents()).json();
    const requests = await (await GET()).json();
    expect(requests).toHaveLength(9);
    expect(requests.every((request: { assignedAgentId: string | null; unassignedReason: string | null }) =>
      request.assignedAgentId === null && request.unassignedReason === null)).toBe(true);
    expect(agents.map((agent: { capacity: number; usedCapacity: number; remainingCapacity: number }) =>
      [agent.capacity, agent.usedCapacity, agent.remainingCapacity])).toEqual([[4, 0, 4], [5, 0, 5], [3, 0, 3]]);
    const before = fs.readFileSync(process.env.OPS_DB_PATH!);
    for (let load = 0; load < 3; load++) {
      expect(await (await GET()).json()).toEqual(requests);
      expect(await (await getAgents()).json()).toEqual(agents);
    }
    expect(fs.readFileSync(process.env.OPS_DB_PATH!)).toEqual(before);
  });

  it("keeps a newly created request unassigned until the assignment endpoint is invoked", async () => {
    const response = await post(JSON.stringify({ title: "New request", priority: 1, skill: "api", effortPoints: 1 }));
    const created = await response.json();
    const requests = await (await GET()).json();
    expect(requests.find((request: { id: string }) => request.id === created.id))
      .toMatchObject({ assignedAgentId: null, unassignedReason: null });
    const agents = await (await getAgents()).json();
    expect(agents.every((agent: { usedCapacity: number }) => agent.usedCapacity === 0)).toBe(true);
    expect((await (await runAssignments()).json()).assignedCount).toBeGreaterThan(0);
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await post("{");
    expect(response.status).toBe(400);
    expect((await response.json()).errors.form).toBeDefined();
  });

  it("returns field errors for invalid input without creating a request", async () => {
    const response = await post(JSON.stringify({ title: "a", priority: 0, skill: "other", effortPoints: 9 }));
    expect(response.status).toBe(400);
    expect(Object.keys((await response.json()).errors)).toEqual(["title", "priority", "skill", "effortPoints"]);
    expect(await (await GET()).json()).toHaveLength(9);
  });

  it("returns 201 and persists a valid request", async () => {
    const response = await post(JSON.stringify({ title: " API fix ", priority: 1, skill: "api", effortPoints: 1 }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ id: "R110", title: "API fix", assignedAgentId: null });
    expect(await (await GET()).json()).toHaveLength(10);
  });

  it("returns new assignment counts and updated agent capacity", async () => {
    expect((await (await runAssignments()).json()).assignedCount).toBe(6);
    expect((await (await runAssignments()).json()).assignedCount).toBe(0);
    const response = await getAgents();
    expect(response.status).toBe(200);
    expect((await response.json()).map((agent: { remainingCapacity: number }) => agent.remainingCapacity)).toEqual([0, 0, 1]);
  });
});
