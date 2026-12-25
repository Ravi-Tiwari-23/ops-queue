import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createStore } from "../lib/db";
import seed from "../data/seed.json";

let directory: string;
let filename: string;

beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), "ops-queue-test-"));
  filename = path.join(directory, "test.sqlite");
});
afterEach(() => { fs.rmSync(directory, { recursive: true, force: true }); });

describe("SQLite persistence", () => {
  it("preserves an unassigned seed database across repeated reopenings", async () => {
    const initial = await createStore(filename).getRequests();
    const before = fs.readFileSync(filename);
    for (let restart = 0; restart < 3; restart++) {
      const reopened = createStore(filename);
      expect(await reopened.getRequests()).toEqual(initial);
      expect((await reopened.getAgents()).map((agent) => agent.remainingCapacity)).toEqual([4, 5, 3]);
    }
    expect(fs.readFileSync(filename)).toEqual(before);
  });

  it("imports capacityPoints and request values from the supplied seed", async () => {
    const store = createStore(filename);
    const agents = await store.getAgents();
    expect(agents.map((agent) => [agent.id, agent.capacity, agent.usedCapacity, agent.remainingCapacity]))
      .toEqual(seed.agents.map((agent) => [agent.id, agent.capacityPoints, 0, agent.capacityPoints]));
    const requests = await store.getRequests();
    for (const original of seed.requests) {
      expect(requests.find((request) => request.id === original.id))
        .toEqual({ ...original, assignedAgentId: null, unassignedReason: null });
    }
  });

  it("seeds three agents and nine requests only once", async () => {
    const store = createStore(filename);
    expect(await store.getAgents()).toHaveLength(3);
    expect(await store.getRequests()).toHaveLength(9);
    expect(await createStore(filename).getRequests()).toHaveLength(9);
    expect(fs.readFileSync(filename).subarray(0, 15).toString()).toBe("SQLite format 3");
  });

  it("keeps created requests across reconnection", async () => {
    const request = await createStore(filename).createRequest({ title: "New API request", priority: 1, skill: "api", effortPoints: 2 });
    expect(request.id).toBe("R110");
    expect(request.assignedAgentId).toBeNull();
    expect(request.unassignedReason).toBeNull();
    expect(new Date(request.createdAt).toISOString()).toBe(request.createdAt);
    const persisted = await createStore(filename).getRequests();
    expect(persisted).toHaveLength(10);
    expect(persisted.find((row) => row.id === request.id)).toEqual(request);
  });

  it("keeps assignments and reasons across reconnection without rewriting unchanged state", async () => {
    const first = await createStore(filename).runAssignments();
    const before = fs.readFileSync(filename);
    expect(first.assignedCount).toBe(6);
    const second = await createStore(filename).runAssignments();
    expect(second.assignedCount).toBe(0);
    expect(fs.readFileSync(filename)).toEqual(before);
    const agents = await createStore(filename).getAgents();
    expect(agents.map((agent) => agent.remainingCapacity)).toEqual([0, 0, 1]);
    const requests = await createStore(filename).getRequests();
    expect(requests.find((request) => request.id === "R105")?.unassignedReason).toBe("no_matching_skill");
  });

  it("serializes overlapping assignments", async () => {
    const results = await Promise.all([createStore(filename).runAssignments(), createStore(filename).runAssignments()]);
    expect(results.map((result) => result.assignedCount).sort()).toEqual([0, 6]);
    const agents = await createStore(filename).getAgents();
    expect(agents.every((agent) => agent.remainingCapacity >= 0)).toBe(true);
  });

  it("keeps the saved database unchanged after a constraint failure", async () => {
    const store = createStore(filename);
    await store.getRequests();
    const before = fs.readFileSync(filename);
    await expect(store.createRequest({ title: "Bad priority", priority: 8, skill: "api", effortPoints: 2 })).rejects.toThrow();
    expect(fs.readFileSync(filename)).toEqual(before);
    expect(await store.getRequests()).toHaveLength(9);
  });

  it("serializes new request IDs", async () => {
    const input = { title: "API request", priority: 2, skill: "api" as const, effortPoints: 1 };
    const created = await Promise.all([createStore(filename).createRequest(input), createStore(filename).createRequest(input)]);
    expect(created.map((request) => request.id).sort()).toEqual(["R110", "R111"]);
  });
});
