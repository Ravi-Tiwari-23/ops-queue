import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import initSqlJs, { Database, SqlJsStatic } from "sql.js";
import lockfile from "proper-lockfile";
import seed from "../data/seed.json";
import { assignRequests } from "./assignment";
import { Agent, AgentCapacity, NewRequest, QueueRequest, compareRequests } from "./types";

let sqlite: Promise<SqlJsStatic> | undefined;

function readAgents(db: Database): Agent[] {
  const rows = db.exec("SELECT id, name, skills, capacity FROM agents ORDER BY id")[0]?.values ?? [];
  return rows.map(([id, name, skills, capacity]) => ({
    id: String(id), name: String(name), skills: JSON.parse(String(skills)), capacity: Number(capacity),
  }));
}

function readRequests(db: Database): QueueRequest[] {
  const rows = db.exec("SELECT id, title, priority, skill, effortPoints, createdAt, assignedAgentId, unassignedReason FROM requests")[0]?.values ?? [];
  return rows.map(([id, title, priority, skill, effortPoints, createdAt, assignedAgentId, unassignedReason]) => ({
    id: String(id), title: String(title), priority: Number(priority), skill: skill as QueueRequest["skill"],
    effortPoints: Number(effortPoints), createdAt: String(createdAt),
    assignedAgentId: assignedAgentId === null ? null : String(assignedAgentId),
    unassignedReason: unassignedReason as QueueRequest["unassignedReason"],
  })).sort(compareRequests);
}

function initialize(db: Database) {
  db.run(`
    CREATE TABLE agents (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      skills TEXT NOT NULL CHECK (json_valid(skills)),
      capacity INTEGER NOT NULL CHECK (capacity >= 0)
    );
    CREATE TABLE requests (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 3 AND 120),
      priority INTEGER NOT NULL CHECK (priority IN (1, 2, 3)),
      skill TEXT NOT NULL CHECK (skill IN ('api', 'ui', 'data', 'security')),
      effortPoints INTEGER NOT NULL CHECK (effortPoints BETWEEN 1 AND 5),
      createdAt TEXT NOT NULL,
      assignedAgentId TEXT REFERENCES agents(id),
      unassignedReason TEXT CHECK (unassignedReason IN ('no_matching_skill', 'no_capacity')),
      CHECK (assignedAgentId IS NULL OR unassignedReason IS NULL)
    );
  `);
  for (const agent of seed.agents) {
    db.run("INSERT INTO agents VALUES (?, ?, ?, ?)", [agent.id, agent.name, JSON.stringify(agent.skills), agent.capacityPoints]);
  }
  for (const request of seed.requests) {
    db.run("INSERT INTO requests VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)", [
      request.id, request.title, request.priority, request.skill, request.effortPoints, request.createdAt,
    ]);
  }
}

export function createStore(filename: string) {
  const file = path.resolve(filename);

  async function transaction<T>(operation: (db: Database) => { value: T; changed: boolean }): Promise<T> {
    sqlite ??= initSqlJs({ locateFile: () => path.join(process.cwd(), "node_modules/sql.js/dist/sql-wasm.wasm") });
    const SQL = await sqlite;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    // Lock the file before loading it so overlapping runs use the latest capacity.
    const release = await lockfile.lock(file, { realpath: false, retries: { retries: 50, minTimeout: 20, maxTimeout: 100 } });
    let db: Database | undefined;
    let temporaryFile: string | undefined;
    try {
      const exists = fs.existsSync(file);
      db = new SQL.Database(exists ? fs.readFileSync(file) : undefined);
      db.run("PRAGMA foreign_keys = ON");
      db.run("BEGIN IMMEDIATE");
      if (!exists) initialize(db);
      const { value, changed } = operation(db);
      db.run("COMMIT");
      if (!exists || changed) {
        temporaryFile = `${file}.${randomUUID()}.tmp`;
        fs.writeFileSync(temporaryFile, db.export());
        // Replace the saved database only after the complete transaction succeeds.
        fs.renameSync(temporaryFile, file);
        temporaryFile = undefined;
      }
      return value;
    } finally {
      db?.close();
      if (temporaryFile && fs.existsSync(temporaryFile)) fs.unlinkSync(temporaryFile);
      await release();
    }
  }

  return {
    getRequests: () => transaction((db) => ({ value: readRequests(db), changed: false })),
    getAgents: () => transaction((db) => {
      const requests = readRequests(db);
      const agents: AgentCapacity[] = readAgents(db).map((agent) => {
        const usedCapacity = requests.filter((request) => request.assignedAgentId === agent.id)
          .reduce((total, request) => total + request.effortPoints, 0);
        return { ...agent, usedCapacity, remainingCapacity: agent.capacity - usedCapacity };
      });
      return { value: agents, changed: false };
    }),
    createRequest: (input: NewRequest) => transaction((db) => {
      const nextId = readRequests(db).reduce((highest, request) => {
        const match = /^R(\d+)$/.exec(request.id);
        return match ? Math.max(highest, Number(match[1])) : highest;
      }, 100) + 1;
      const request: QueueRequest = {
        ...input, id: `R${nextId}`, createdAt: new Date().toISOString(), assignedAgentId: null, unassignedReason: null,
      };
      db.run("INSERT INTO requests VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)", [
        request.id, request.title, request.priority, request.skill, request.effortPoints, request.createdAt,
      ]);
      return { value: request, changed: true };
    }),
    runAssignments: () => transaction((db) => {
      const existing = readRequests(db);
      const { requests, result } = assignRequests(readAgents(db), existing);
      let changed = false;
      for (let index = 0; index < requests.length; index++) {
        const request = requests[index];
        const previous = existing[index];
        if (request.assignedAgentId !== previous.assignedAgentId || request.unassignedReason !== previous.unassignedReason) {
          db.run("UPDATE requests SET assignedAgentId = ?, unassignedReason = ? WHERE id = ?", [
            request.assignedAgentId, request.unassignedReason, request.id,
          ]);
          changed = true;
        }
      }
      return { value: result, changed };
    }),
  };
}

export function getStore() {
  return createStore(process.env.OPS_DB_PATH ?? path.join(process.cwd(), "data", "ops.sqlite"));
}
