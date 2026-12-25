import { describe, expect, it } from "vitest";
import { assignRequests } from "../lib/assignment";
import { Agent, QueueRequest } from "../lib/types";
import seed from "../data/seed.json";

const agent = (overrides: Partial<Agent> = {}): Agent => ({ id: "A1", name: "Test", skills: ["api"], capacity: 4, ...overrides });
const request = (overrides: Partial<QueueRequest> = {}): QueueRequest => ({
  id: "R1", title: "Test request", priority: 2, skill: "api", effortPoints: 3,
  createdAt: "2026-11-10T09:00:00Z", assignedAgentId: null, unassignedReason: null, ...overrides,
});

describe("assignment", () => {
  it("records a skill mismatch", () => {
    const { result } = assignRequests([agent()], [request({ skill: "security" })]);
    expect(result.unassignedReasons).toEqual({ R1: "no_matching_skill" });
  });

  it("records insufficient capacity", () => {
    const { result } = assignRequests([agent({ capacity: 2 })], [request()]);
    expect(result.unassignedReasons).toEqual({ R1: "no_capacity" });
  });

  it("breaks equal agent capacity ties using the lowest ID", () => {
    const { requests } = assignRequests([agent({ id: "A2" }), agent()], [request()]);
    expect(requests[0].assignedAgentId).toBe("A1");
  });

  it("chooses the most remaining capacity after assignment", () => {
    const { requests } = assignRequests([agent(), agent({ id: "A2", capacity: 5 })], [request()]);
    expect(requests[0].assignedAgentId).toBe("A2");
  });

  it("allows an exact capacity match", () => {
    expect(assignRequests([agent({ capacity: 3 })], [request()]).result.assignedCount).toBe(1);
  });

  it("uses priority order", () => {
    const { requests } = assignRequests([agent()], [request(), request({ id: "R2", priority: 1 })]);
    expect(requests.map((row) => row.assignedAgentId)).toEqual([null, "A1"]);
  });

  it("uses creation time within a priority", () => {
    const { requests } = assignRequests([agent()], [request(), request({ id: "R2", createdAt: "2026-11-10T08:00:00Z" })]);
    expect(requests.map((row) => row.assignedAgentId)).toEqual([null, "A1"]);
  });

  it("uses request ID when priority and timestamps match", () => {
    const { requests } = assignRequests([agent()], [request({ id: "R2" }), request()]);
    expect(requests.map((row) => row.assignedAgentId)).toEqual([null, "A1"]);
  });

  it("counts existing assignments and keeps them unchanged", () => {
    const existing = request({ id: "R0", assignedAgentId: "A1" });
    const { requests, result } = assignRequests([agent()], [existing, request()]);
    expect(requests[0]).toEqual(existing);
    expect(result.assignedCount).toBe(0);
    expect(result.unassignedReasons.R1).toBe("no_capacity");
  });

  it("updates capacity before processing the next request", () => {
    const { result } = assignRequests([agent()], [request(), request({ id: "R2" })]);
    expect(result.assignedCount).toBe(1);
    expect(result.unassignedIds).toEqual(["R2"]);
  });

  it("clears an earlier reason when capacity becomes available", () => {
    const { requests } = assignRequests([agent()], [request({ unassignedReason: "no_capacity" })]);
    expect(requests[0].assignedAgentId).toBe("A1");
    expect(requests[0].unassignedReason).toBeNull();
  });

  it("does not modify input data", () => {
    const input = [request()];
    assignRequests([agent()], input);
    expect(input[0].assignedAgentId).toBeNull();
  });

  it("produces the expected seed assignments and is idempotent", () => {
    const input = seed.requests.map((row) => request(row as Partial<QueueRequest>));
    const agents = seed.agents.map((row) => agent({ ...row, skills: row.skills as Agent["skills"], capacity: row.capacityPoints }));
    const first = assignRequests(agents, input);
    expect(first.result).toEqual({
      assignedCount: 6, unassignedIds: ["R105", "R106", "R108"],
      unassignedReasons: { R105: "no_matching_skill", R106: "no_capacity", R108: "no_capacity" },
    });
    expect(Object.fromEntries(first.requests.map((row) => [row.id, row.assignedAgentId]))).toEqual({
      R101: "A2", R102: "A1", R103: "A3", R104: "A2", R105: null,
      R106: null, R107: "A1", R108: null, R109: "A2",
    });
    const second = assignRequests(agents, first.requests);
    expect(second.result.assignedCount).toBe(0);
    expect(second.requests).toEqual(first.requests);
  });
});
