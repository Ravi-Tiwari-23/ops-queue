# Ops Queue

Create requests and assign them to agents by skill and capacity

Next.js App Router, React, TypeScript, plain CSS and SQLite using sql.js

## Setup

Use Node.js 22.13 or newer and npm

```sh
npm install
npm run dev
```

Open http://localhost:3000

The first API call creates `data/ops.sqlite` from the seed data and later runs keep existing data

## Checks

```sh
npm test
npm run typecheck
npm run lint
npm run build
npm start
```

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

Assumptions: this is a local app without login or editing, and assignments keep consuming capacity

With more time: add a completed status to release capacity

Seed note: the supplied file has 18 effort points, although the brief says 17

Incomplete functionality: none

Development time: To be updated after final verification

AI assistance: ChatGPT/Codex helped with implementation, simplification and testing
