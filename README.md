# Oms Queue

Assign requests by skill and available capacity

Next.js, React, TypeScript, CSS and SQLite (sql.js)

## Setup

Requires Node.js 22.23.0 and npm

```sh
npm install
npm run dev
```

Open http://localhost:3000

SQLite seeds once from `data/seed.json` into `data/ops.sqlite`. Local `.env.local` selects `data/demo.sqlite` through `OPS_DB_PATH`. Existing data persists

## Checks

```sh
npm test
npm run typecheck
npm run lint
npm run build
npm start
```

## Design Notes

Agents and requests use separate SQLite tables. Skills are stored as JSON, and requests reference agent IDs.

Requests are sorted by priority, time and ID, then assigned by skill and remaining capacity. Agent ID breaks ties, and existing assignments stay unchanged.

I assumed local use and that assigned work keeps using capacity. With more time, I would add a completed status to free capacity.
