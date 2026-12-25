export const skills = ["api", "ui", "data", "security"] as const;
export type Skill = (typeof skills)[number];
export type Reason = "no_matching_skill" | "no_capacity";

export interface Agent {
  id: string;
  name: string;
  skills: Skill[];
  capacity: number;
}

export interface AgentCapacity extends Agent {
  usedCapacity: number;
  remainingCapacity: number;
}

export interface QueueRequest {
  id: string;
  title: string;
  priority: number;
  skill: Skill;
  effortPoints: number;
  createdAt: string;
  assignedAgentId: string | null;
  unassignedReason: Reason | null;
}

export interface NewRequest {
  title: string;
  priority: number;
  skill: Skill;
  effortPoints: number;
}

export interface AssignmentResult {
  assignedCount: number;
  unassignedIds: string[];
  unassignedReasons: Record<string, Reason>;
}

export const reasonLabels: Record<Reason, string> = {
  no_matching_skill: "No matching skill",
  no_capacity: "Insufficient capacity",
};

export function compareRequests(a: QueueRequest, b: QueueRequest) {
  return a.priority - b.priority || Date.parse(a.createdAt) - Date.parse(b.createdAt) || compareIds(a.id, b.id);
}

export function compareIds(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}
