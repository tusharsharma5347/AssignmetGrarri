# Project Audit Service (Node/Express + Postgres)
Backend service that tracks every change to a `project` entity and supports historical queries.

## 1) Data Model and Rationale
- `projects(id VARCHAR PRIMARY KEY, data JSONB, created_at, updated_at)`: stores current state; JSONB keeps schema flexible while remaining indexable.
- `audit_events(id SERIAL PK, entity_type, entity_id, action, timestamp TIMESTAMPTZ, diff JSONB)`: append-only log of changed fields only; keeps audit independent from current state. Indexes on `(entity_type, entity_id)` and `timestamp` optimize history/time queries.

## 2) How Diffs Are Computed
In app code (`utils/audit.js`), `calculateDiff(oldData, newData)` compares objects and emits only changed keys:
```js
{ field: { old: <prev>, new: <next> } }
```
- Uses deep equality via `JSON.stringify` to detect changes.
- Create: all fields emitted as `{old: null, new: value}`.
- Update: only modified fields included.
- Delete: all fields emitted as `{old: value, new: null}`.
No database triggers or external diff libs; all logic in code.

## 3) How State Reconstruction Works
Function `getProjectStateAtTimestamp(id, ts)` replays audit events up to `ts` ordered by time:
1. Start with empty state.
2. For each `create`/`update`, apply `diff` changes (set new value or delete when `new` is null).
3. If a `delete` event occurs before/at `ts`, return `null` (project absent).
Result: reconstructed `data` at any timestamp without storing full snapshots.

## 4) Behavior at Scale
- **Read paths**: History and reconstruction use indexed scans on `(entity_type, entity_id, timestamp)`.
- **Write paths**: Each mutation writes once to `projects` and once to `audit_events` within a transaction.
- **Growth considerations**: For very large audit logs, consider table partitioning by time, archiving cold events, and caching reconstructed states for hot keys/timestamps. Current design remains correct but reconstruction is O(events) for a project.

## 5) One Design Decision I’m Not Fully Satisfied With
State reconstruction replays all events from the start. It’s simple and satisfies the “no snapshots” rule, but for extremely long histories latency can grow. If allowed, periodic checkpoints/snapshots per entity would cap replay cost, at the expense of storage and added complexity.

## Quick Start
1) Install deps: `npm install`  
2) Set env in `.env` (see below)  
3) Create DB: `createdb project_audit_db` (or your name)  
4) Setup schema: `npm run setup-db`  
5) Run: `npm start`

`.env` keys (defaults): `DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, PORT`

## API (summary)
- `POST /projects` create
- `PATCH /projects/:id` partial update
- `DELETE /projects/:id` delete
- `GET /projects/:id/history` full audit trail
- `GET /projects/:id/changed-fields` list changed fields
- `GET /projects/:id/state?timestamp=ISO` state at time
- `GET /projects/:id/compare?timestamp1=ISO&timestamp2=ISO` diff between times

**For detailed API examples with curl commands, see [API_EXAMPLES.md](./API_EXAMPLES.md)**

