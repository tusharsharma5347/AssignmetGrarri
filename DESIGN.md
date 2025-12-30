# Design Decisions and Trade-offs

## Architecture Overview

The system is built as a RESTful API using Node.js/Express.js with PostgreSQL as the database. All audit logic is implemented in application code without using database triggers, ORM features, or external libraries.

## Data Modeling

### Database Schema

**projects table:**
- `id` (VARCHAR): Primary key, user-provided string identifier
- `data` (JSONB): Flexible JSON structure that can change over time
- `created_at`, `updated_at`: Timestamps for tracking

**audit_events table:**
- `id` (SERIAL): Auto-incrementing primary key
- `entity_type` (VARCHAR): Type of entity (currently 'project')
- `entity_id` (VARCHAR): ID of the entity being audited
- `action` (VARCHAR): Action performed (create, update, delete)
- `timestamp` (TIMESTAMP WITH TIME ZONE): When the action occurred
- `diff` (JSONB): Only changed fields with old/new values

**Indexes:**
- Index on `entity_id` for fast history queries
- Index on `timestamp` for time-based queries
- Composite index on `(entity_type, entity_id)` for entity-specific queries

### Why This Design?

1. **Separate audit table**: Keeps audit trail independent from current data, allowing historical queries without affecting current state queries.

2. **JSONB for flexibility**: PostgreSQL's JSONB allows storing flexible JSON structures while maintaining query capabilities and indexing support.

3. **Diff-only storage**: Only storing changed fields reduces storage overhead and makes it clear what actually changed in each event.

4. **Timestamp with timezone**: Ensures accurate time tracking across different timezones.

## Audit Event Generation

### Diff Calculation

The `calculateDiff` function in `utils/audit.js` compares two objects and returns only changed fields:

```javascript
{
  "field_name": {
    "old": <previous_value>,
    "new": <new_value>
  }
}
```

**Key decisions:**
- Uses JSON.stringify for deep comparison (handles nested objects)
- Only includes fields that actually changed
- Handles null/undefined cases explicitly
- No external libraries (as per requirements)

### Event Creation

Each operation generates an audit event:

1. **Create**: Diff contains all fields as `{old: null, new: value}`
2. **Update**: Diff contains only changed fields
3. **Delete**: Diff contains all fields as `{old: value, new: null}`

**Transaction safety**: All operations use database transactions to ensure atomicity - either both the operation and audit event succeed, or both fail.

## Query Strategy

### 1. Full Change History

Simple query: `SELECT * FROM audit_events WHERE entity_id = ? ORDER BY timestamp ASC`

**Performance**: Indexed on `entity_id`, efficient for any project.

### 2. Changed Fields

Fetches all history events, extracts all field names from diffs, returns unique sorted list.

**Trade-off**: In-memory processing is acceptable for reasonable history sizes. For very large histories, could be optimized with a database aggregation query.

### 3. State Reconstruction

Replays all audit events up to the given timestamp:
- Starts with empty state
- Applies create/update events by merging diffs
- Stops if delete event is encountered

**Why replay?**
- No full snapshots stored (as per requirements)
- Replay is efficient for reasonable number of events
- Accurate reconstruction at any point in time

**Edge cases handled:**
- Project created after timestamp → returns null
- Project deleted before timestamp → returns null
- No events before timestamp but project exists → returns current state

### 4. State Comparison

Reconstructs both states and calculates diff between them.

**Efficiency**: Could be optimized by finding the common ancestor timestamp and only replaying from there, but current approach is simpler and correct.

## API Design

### RESTful Endpoints

- `POST /projects` - Create
- `PATCH /projects/:id` - Partial update
- `DELETE /projects/:id` - Delete
- `GET /projects/:id/history` - Query operations
- `GET /projects/:id/changed-fields`
- `GET /projects/:id/state?timestamp=...`
- `GET /projects/:id/compare?timestamp1=...&timestamp2=...`

**Why PATCH for updates?**
- Supports partial updates (as required)
- Semantic correctness for partial modifications

### Error Handling

- 400: Bad request (validation errors)
- 404: Resource not found
- 409: Conflict (duplicate ID on create)
- 500: Internal server error

## Trade-offs and Limitations

### Current Approach

**Advantages:**
- Simple, maintainable code
- No external dependencies for audit logic
- Flexible data structure
- Accurate historical reconstruction

**Limitations:**
- State reconstruction requires replaying all events (O(n) where n = number of events)
- For very high-frequency updates, this could become slow
- Changed fields query loads all history into memory

### Alternative Approaches Considered

1. **Event Sourcing**: Current approach is similar but simpler - stores current state + events rather than events-only
   - **Why not**: Requirements specify storing current state in projects table

2. **Periodic Snapshots**: Store full snapshots at intervals
   - **Why not**: Explicitly disallowed in requirements

3. **Versioned Tables**: Separate table per version
   - **Why not**: Explicitly disallowed in requirements

4. **Database Triggers**: Automatic audit on database level
   - **Why not**: Explicitly disallowed in requirements

## Scalability Considerations

For production use, consider:

1. **Partitioning**: Partition `audit_events` by timestamp for very large datasets
2. **Archival**: Move old audit events to cold storage
3. **Caching**: Cache reconstructed states for frequently accessed timestamps
4. **Optimization**: For state reconstruction, could maintain a "checkpoint" system with periodic snapshots (but this would require relaxing the "no snapshots" requirement)

## Testing Recommendations

1. **Unit tests**: Test diff calculation with various data structures
2. **Integration tests**: Test CRUD operations and audit event generation
3. **Query tests**: Test state reconstruction accuracy
4. **Edge cases**: Deleted projects, timestamps before creation, etc.

## Code Organization

```
/
├── server.js              # Express app setup
├── routes/
│   └── projects.js        # API route handlers
├── models/
│   └── project.js         # Business logic and database operations
├── db/
│   └── connection.js      # Database connection pool
├── utils/
│   └── audit.js           # Audit utility functions (diff calculation)
└── scripts/
    └── setup-database.js  # Database schema setup
```

**Separation of concerns:**
- Routes: HTTP handling and validation
- Models: Business logic and database operations
- Utils: Reusable utility functions
- Scripts: Setup and maintenance

