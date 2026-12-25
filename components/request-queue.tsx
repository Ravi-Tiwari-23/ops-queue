import { useState } from "react";
import { AgentCapacity, QueueRequest, reasonLabels } from "@/lib/types";

interface Props {
  requests: QueueRequest[];
  agents: AgentCapacity[];
}

export default function RequestQueue({ requests, agents }: Props) {
  const [priority, setPriority] = useState("all");
  const [assignment, setAssignment] = useState("all");
  const filtered = requests.filter((request) =>
    (priority === "all" || request.priority === Number(priority)) &&
    (assignment === "all" || (assignment === "assigned" ? !!request.assignedAgentId : !request.assignedAgentId)),
  );

  return <>
    <div className="filters">
      <div><label htmlFor="priority-filter">Priority</label>
        <select id="priority-filter" value={priority} onChange={(event) => setPriority(event.target.value)}>
          <option value="all">All priorities</option><option value="1">Priority 1</option><option value="2">Priority 2</option><option value="3">Priority 3</option>
        </select>
      </div>
      <div><label htmlFor="assignment-filter">Assignment</label>
        <select id="assignment-filter" value={assignment} onChange={(event) => setAssignment(event.target.value)}>
          <option value="all">All assignments</option><option value="assigned">Assigned</option><option value="unassigned">Unassigned</option>
        </select>
      </div>
      <p className="filter-count" aria-live="polite">{filtered.length} of {requests.length} requests</p>
    </div>
    {filtered.length === 0 ? <p className="empty">No requests match these filters</p> :
      <div className="table-wrapper" role="region" aria-label="Request queue table" tabIndex={0}>
        <table className="request-table">
          <thead><tr><th scope="col">Request ID</th><th scope="col">Title</th><th scope="col">Priority</th><th scope="col">Required skill</th><th scope="col">Effort points</th><th scope="col">Assignment status</th><th scope="col">Agent or reason</th></tr></thead>
          <tbody>{filtered.map((request) => <tr key={request.id}>
            <th scope="row">{request.id}</th><td className="request-title">{request.title}</td>
            <td>{request.priority}</td><td>{request.skill}</td><td>{request.effortPoints}</td>
            <td className={request.assignedAgentId ? "assigned" : request.unassignedReason ? "unassigned" : "muted"}>
              {request.assignedAgentId ? "Assigned" : request.unassignedReason ? "Unassigned" : "Pending assignment"}
            </td>
            <td>{request.assignedAgentId
              ? agents.find((agent) => agent.id === request.assignedAgentId)?.name ?? request.assignedAgentId
              : request.unassignedReason ? reasonLabels[request.unassignedReason] : "Not assigned"}</td>
          </tr>)}</tbody>
        </table>
      </div>}
  </>;
}
