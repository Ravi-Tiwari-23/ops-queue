import { Agent, AssignmentResult, QueueRequest, compareIds, compareRequests } from "./types";

export function assignRequests(agents: Agent[], requests: QueueRequest[]) {
  const remaining = new Map(agents.map((agent) => [agent.id, agent.capacity]));
  const updated = requests.map((request) => ({ ...request }));
  for (const request of updated) {
    if (request.assignedAgentId) {
      const id = request.assignedAgentId;
      remaining.set(id, (remaining.get(id) ?? 0) - request.effortPoints);
    }
  }

  const result: AssignmentResult = { assignedCount: 0, unassignedIds: [], unassignedReasons: {} };
  const pending = updated.filter((request) => !request.assignedAgentId).sort(compareRequests);
  for (const request of pending) {
    const matching = agents.filter((agent) => agent.skills.includes(request.skill));
    const eligible = matching
      .filter((agent) => remaining.get(agent.id)! >= request.effortPoints)
      .sort((a, b) => remaining.get(b.id)! - remaining.get(a.id)! || compareIds(a.id, b.id));
    const selected = eligible[0];
    if (selected) {
      request.assignedAgentId = selected.id;
      request.unassignedReason = null;
      remaining.set(selected.id, remaining.get(selected.id)! - request.effortPoints);
      result.assignedCount++;
    } else {
      request.unassignedReason = matching.length ? "no_capacity" : "no_matching_skill";
      result.unassignedIds.push(request.id);
      result.unassignedReasons[request.id] = request.unassignedReason;
    }
  }
  return { requests: updated, result };
}
