# Sample API Calls

This document provides example API calls for testing the Project Audit Service.

**Base URL**: `http://localhost:3000`

## 1. Create a Project

```bash
curl -X POST http://localhost:3000/projects \
  -H "Content-Type: application/json" \
  -d '{
    "id": "project-1",
    "data": {
      "name": "My First Project",
      "status": "draft",
      "price": 100,
      "description": "A sample project"
    }
  }'
```

**Response:**
```json
{
  "id": "project-1",
  "data": {
    "name": "My First Project",
    "status": "draft",
    "price": 100,
    "description": "A sample project"
  },
  "created_at": "2024-01-15T10:30:00.000Z",
  "updated_at": "2024-01-15T10:30:00.000Z"
}
```

## 2. Update a Project (Partial Update)

```bash
curl -X PATCH http://localhost:3000/projects/project-1 \
  -H "Content-Type: application/json" \
  -d '{
    "price": 120,
    "status": "approved"
  }'
```

**Response:**
```json
{
  "id": "project-1",
  "data": {
    "name": "My First Project",
    "status": "approved",
    "price": 120,
    "description": "A sample project"
  },
  "created_at": "2024-01-15T10:30:00.000Z",
  "updated_at": "2024-01-15T10:35:00.000Z"
}
```

## 3. Get Full Change History

```bash
curl http://localhost:3000/projects/project-1/history
```

**Response:**
```json
{
  "project_id": "project-1",
  "history": [
    {
      "id": 1,
      "entity_type": "project",
      "entity_id": "project-1",
      "action": "create",
      "timestamp": "2024-01-15T10:30:00.000Z",
      "diff": {
        "name": { "old": null, "new": "My First Project" },
        "status": { "old": null, "new": "draft" },
        "price": { "old": null, "new": 100 },
        "description": { "old": null, "new": "A sample project" }
      }
    },
    {
      "id": 2,
      "entity_type": "project",
      "entity_id": "project-1",
      "action": "update",
      "timestamp": "2024-01-15T10:35:00.000Z",
      "diff": {
        "price": { "old": 100, "new": 120 },
        "status": { "old": "draft", "new": "approved" }
      }
    }
  ]
}
```

## 4. Get All Changed Fields

```bash
curl http://localhost:3000/projects/project-1/changed-fields
```

**Response:**
```json
{
  "project_id": "project-1",
  "changed_fields": ["description", "name", "price", "status"]
}
```

## 5. Reconstruct State at Timestamp

```bash
curl "http://localhost:3000/projects/project-1/state?timestamp=2024-01-15T10:32:00.000Z"
```

**Response:**
```json
{
  "id": "project-1",
  "data": {
    "name": "My First Project",
    "status": "draft",
    "price": 100,
    "description": "A sample project"
  },
  "reconstructed_at": "2024-01-15T10:32:00.000Z"
}
```

## 6. Compare States Between Two Timestamps

```bash
curl "http://localhost:3000/projects/project-1/compare?timestamp1=2024-01-15T10:30:00.000Z&timestamp2=2024-01-15T10:35:00.000Z"
```

**Response:**
```json
{
  "timestamp1": "2024-01-15T10:30:00.000Z",
  "timestamp2": "2024-01-15T10:35:00.000Z",
  "state1": {
    "name": "My First Project",
    "status": "draft",
    "price": 100,
    "description": "A sample project"
  },
  "state2": {
    "name": "My First Project",
    "status": "approved",
    "price": 120,
    "description": "A sample project"
  },
  "diff": {
    "price": { "old": 100, "new": 120 },
    "status": { "old": "draft", "new": "approved" }
  }
}
```

## 7. Delete a Project

```bash
curl -X DELETE http://localhost:3000/projects/project-1
```

**Response:**
```json
{
  "message": "Project deleted successfully"
}
```

## Complete Test Scenario

Here's a complete workflow to test all functionality:

```bash
# 1. Create project
curl -X POST http://localhost:3000/projects \
  -H "Content-Type: application/json" \
  -d '{"id": "test-project", "data": {"name": "Test", "value": 100}}'

# 2. Update project
curl -X PATCH http://localhost:3000/projects/test-project \
  -H "Content-Type: application/json" \
  -d '{"value": 150, "status": "active"}'

# 3. Get history
curl http://localhost:3000/projects/test-project/history

# 4. Get changed fields
curl http://localhost:3000/projects/test-project/changed-fields

# 5. Get state at a specific time (use timestamp from step 1)
curl "http://localhost:3000/projects/test-project/state?timestamp=2024-01-15T10:00:00.000Z"

# 6. Compare states (use timestamps from steps 1 and 2)
curl "http://localhost:3000/projects/test-project/compare?timestamp1=2024-01-15T10:00:00.000Z&timestamp2=2024-01-15T10:05:00.000Z"

# 7. Delete project
curl -X DELETE http://localhost:3000/projects/test-project
```

## Using Postman or Similar Tools

1. **Create Project**
   - Method: POST
   - URL: `http://localhost:3000/projects`
   - Headers: `Content-Type: application/json`
   - Body (raw JSON):
     ```json
     {
       "id": "project-1",
       "data": {
         "name": "Sample Project",
         "price": 100
       }
     }
     ```

2. **Update Project**
   - Method: PATCH
   - URL: `http://localhost:3000/projects/project-1`
   - Headers: `Content-Type: application/json`
   - Body (raw JSON):
     ```json
     {
       "price": 120,
       "status": "approved"
     }
     ```

3. **Get History**
   - Method: GET
   - URL: `http://localhost:3000/projects/project-1/history`

4. **Get Changed Fields**
   - Method: GET
   - URL: `http://localhost:3000/projects/project-1/changed-fields`

5. **Reconstruct State**
   - Method: GET
   - URL: `http://localhost:3000/projects/project-1/state?timestamp=2024-01-15T10:30:00.000Z`

6. **Compare States**
   - Method: GET
   - URL: `http://localhost:3000/projects/project-1/compare?timestamp1=2024-01-15T10:30:00.000Z&timestamp2=2024-01-15T10:35:00.000Z`

7. **Delete Project**
   - Method: DELETE
   - URL: `http://localhost:3000/projects/project-1`

