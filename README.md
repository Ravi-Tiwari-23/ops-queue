# Ops Queue

Create requests and assign them to agents by skill and capacity

Next.js App Router, React, TypeScript, plain CSS and SQLite using sql.js

## Setup

Use Node.js 22.23.0 (pinned in `.nvmrc`) and npm

```sh
npm install
npm run dev
```

Open http://localhost:3000

The first API call creates `data/ops.sqlite` from `data/seed.json` unless `OPS_DB_PATH` selects another file. New databases start with nine unassigned requests and full capacity. Existing data is never reseeded

The local `.env.local` selects `data/demo.sqlite`. Remove its `OPS_DB_PATH` override to use the preserved `data/ops.sqlite`. Environment and database files are ignored by Git

## Checks

```sh
npm test
npm run typecheck
npm run lint
npm run build
npm start
```

Tests use isolated temporary databases

## API

GET `/api/agents` and `/api/requests`

POST `/api/assignments/run` to assign requests

POST `/api/requests` with this body

```json
{ "title": "Fix API filter", "priority": 2, "skill": "api", "effortPoints": 1 }
```

## Design Notes

Agents store skills as JSON and requests reference an agent ID

Unassigned requests are sorted by priority, creation time and ID, then assigned to the skilled agent with the most remaining capacity after assignment, with agent ID breaking ties

Existing assignments stay unchanged and count towards capacity, while transactions and a file lock protect saved data

Assumptions and limitations: local use only, no login or editing, and assignments keep consuming capacity

With more time: add a completed status to release capacity

The supplied seed has 3 agents, 9 requests, 12 capacity points and 18 effort points

Development time: To be updated after final verification

AI assistance: ChatGPT/Codex helped with implementation, simplification and testing
