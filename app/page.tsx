"use client";

import { useCallback, useEffect, useState } from "react";
import { AgentCapacity, AssignmentResult, QueueRequest, reasonLabels } from "@/lib/types";
import RequestForm from "@/components/request-form";
import RequestQueue from "@/components/request-queue";

export default function Home() {
  const [agents, setAgents] = useState<AgentCapacity[]>([]);
  const [requests, setRequests] = useState<QueueRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [assignmentError, setAssignmentError] = useState("");
  const [result, setResult] = useState<AssignmentResult | null>(null);

  const refresh = useCallback(async () => {
    const [agentsResponse, requestsResponse] = await Promise.all([
      fetch("/api/agents", { cache: "no-store" }),
      fetch("/api/requests", { cache: "no-store" }),
    ]);
    if (!agentsResponse.ok || !requestsResponse.ok) throw new Error("Unable to load data. Try again");
    const [agentData, requestData] = await Promise.all([agentsResponse.json(), requestsResponse.json()]);
    setAgents(agentData);
    setRequests(requestData);
  }, []);

  const initialLoad = useCallback(async () => {
    setLoading(true);
    setError("");
    try { await refresh(); }
    catch { setError("Unable to load data. Try again"); }
    finally { setLoading(false); }
  }, [refresh]);

  useEffect(() => { void initialLoad(); }, [initialLoad]);

  async function runAssignments() {
    if (running || saving) return;
    setRunning(true);
    setAssignmentError("");
    setResult(null);
    try {
      const response = await fetch("/api/assignments/run", { method: "POST" });
      if (!response.ok) throw new Error("Unable to run assignment. Try again");
      setResult(await response.json());
      try { await refresh(); }
      catch { setError("Assignment saved. Reload to see updated data"); }
    } catch {
      setAssignmentError("Unable to run assignment. Try again");
    } finally { setRunning(false); }
  }

  async function requestCreated() {
    setResult(null);
    setAssignmentError("");
    try { await refresh(); }
    catch { setError("Request saved. Reload to see updated data"); }
  }

  return <main className="page">
    <header className="header">
      <div><h1>Ops Queue</h1><p className="subtitle">Request triage and assignment</p></div>
      <button className="primary" onClick={runAssignments} disabled={loading || running || saving || !!error}>
        {running ? "Assigning" : "Run assignment"}
      </button>
    </header>

    {error && <div role="alert" className="message error">{error}
      <button onClick={initialLoad} disabled={loading}>Reload</button>
    </div>}
    {loading ? <p role="status" className="loading">Loading requests</p> : <>
      <section aria-labelledby="agents-heading">
        <h2 id="agents-heading">Agent availability</h2>
        <div className="table-wrapper" role="region" aria-label="Agent availability table" tabIndex={0}>
          <table>
            <thead><tr><th scope="col">Agent name</th><th scope="col">Agent ID</th><th scope="col">Supported skills</th><th scope="col">Total capacity</th><th scope="col">Used capacity</th><th scope="col">Remaining capacity</th></tr></thead>
            <tbody>{agents.map((agent) => <tr key={agent.id}>
              <th scope="row">{agent.name}</th><td>{agent.id}</td><td>{agent.skills.join(", ")}</td>
              <td>{agent.capacity}</td><td>{agent.usedCapacity}</td><td>{agent.remainingCapacity}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="form-heading">
        <h2 id="form-heading">Add request</h2>
        <RequestForm onCreated={requestCreated} disabled={running || !!error} onSavingChange={setSaving} />
      </section>

      <section aria-labelledby="queue-heading">
        <h2 id="queue-heading">Request queue</h2>
        <RequestQueue requests={requests} agents={agents} />
      </section>

      <div aria-live="polite" aria-atomic="true">
        {running && <p className="message">Assigning requests</p>}
        {assignmentError && <p className="message error" role="alert">{assignmentError}</p>}
        {result && <div className="message">
          <p>{result.assignedCount} newly assigned, {result.unassignedIds.length} unassigned</p>
          {result.unassignedIds.length > 0 && <ul>
            {result.unassignedIds.map((id) => <li key={id}>{id}: {reasonLabels[result.unassignedReasons[id]]}</li>)}
          </ul>}
        </div>}
      </div>
    </>}
  </main>;
}
