const pool = require('../db/connection');
const { calculateDiff, createAuditEvent } = require('../utils/audit');

const ENTITY_TYPE = 'project';

async function createProject(id, data) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const projectResult = await client.query(
      'INSERT INTO projects (id, data, created_at, updated_at) VALUES ($1, $2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) RETURNING *',
      [id, JSON.stringify(data)]
    );

    const createDiff = {};
    for (const key in data) {
      createDiff[key] = { old: null, new: data[key] };
    }

    const auditEvent = createAuditEvent(ENTITY_TYPE, id, 'create', createDiff);
    await client.query(
      'INSERT INTO audit_events (entity_type, entity_id, action, timestamp, diff) VALUES ($1, $2, $3, $4, $5)',
      [
        auditEvent.entity_type,
        auditEvent.entity_id,
        auditEvent.action,
        auditEvent.timestamp,
        JSON.stringify(auditEvent.diff),
      ]
    );

    await client.query('COMMIT');

    return {
      id: projectResult.rows[0].id,
      data: projectResult.rows[0].data,
      created_at: projectResult.rows[0].created_at,
      updated_at: projectResult.rows[0].updated_at,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateProject(id, newData) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const currentResult = await client.query('SELECT * FROM projects WHERE id = $1', [id]);
    if (currentResult.rows.length === 0) {
      throw new Error('Project not found');
    }

    const currentData = currentResult.rows[0].data;
    const mergedData = { ...currentData, ...newData };
    const diff = calculateDiff(currentData, mergedData);

    if (Object.keys(diff).length === 0) {
      await client.query('COMMIT');
      return {
        id: currentResult.rows[0].id,
        data: currentData,
        created_at: currentResult.rows[0].created_at,
        updated_at: currentResult.rows[0].updated_at,
      };
    }

    const updateResult = await client.query(
      'UPDATE projects SET data = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING *',
      [JSON.stringify(mergedData), id]
    );

    const auditEvent = createAuditEvent(ENTITY_TYPE, id, 'update', diff);
    await client.query(
      'INSERT INTO audit_events (entity_type, entity_id, action, timestamp, diff) VALUES ($1, $2, $3, $4, $5)',
      [
        auditEvent.entity_type,
        auditEvent.entity_id,
        auditEvent.action,
        auditEvent.timestamp,
        JSON.stringify(auditEvent.diff),
      ]
    );

    await client.query('COMMIT');

    return {
      id: updateResult.rows[0].id,
      data: updateResult.rows[0].data,
      created_at: updateResult.rows[0].created_at,
      updated_at: updateResult.rows[0].updated_at,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function deleteProject(id) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const currentResult = await client.query('SELECT * FROM projects WHERE id = $1', [id]);
    if (currentResult.rows.length === 0) {
      throw new Error('Project not found');
    }

    const currentData = currentResult.rows[0].data;

    await client.query('DELETE FROM projects WHERE id = $1', [id]);

    const deleteDiff = {};
    for (const key in currentData) {
      deleteDiff[key] = { old: currentData[key], new: null };
    }

    const auditEvent = createAuditEvent(ENTITY_TYPE, id, 'delete', deleteDiff);
    await client.query(
      'INSERT INTO audit_events (entity_type, entity_id, action, timestamp, diff) VALUES ($1, $2, $3, $4, $5)',
      [
        auditEvent.entity_type,
        auditEvent.entity_id,
        auditEvent.action,
        auditEvent.timestamp,
        JSON.stringify(auditEvent.diff),
      ]
    );

    await client.query('COMMIT');

    return { message: 'Project deleted successfully' };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function getProject(id) {
  const result = await pool.query('SELECT * FROM projects WHERE id = $1', [id]);
  if (result.rows.length === 0) {
    return null;
  }
  return {
    id: result.rows[0].id,
    data: result.rows[0].data,
    created_at: result.rows[0].created_at,
    updated_at: result.rows[0].updated_at,
  };
}

async function getProjectHistory(id) {
  const result = await pool.query(
    'SELECT * FROM audit_events WHERE entity_type = $1 AND entity_id = $2 ORDER BY timestamp ASC',
    [ENTITY_TYPE, id]
  );

  return result.rows.map((row) => ({
    id: row.id,
    entity_type: row.entity_type,
    entity_id: row.entity_id,
    action: row.action,
    timestamp: row.timestamp,
    diff: row.diff,
  }));
}

async function getChangedFields(id) {
  const history = await getProjectHistory(id);
  const changedFields = new Set();

  history.forEach((event) => {
    if (event.diff) {
      Object.keys(event.diff).forEach((field) => {
        changedFields.add(field);
      });
    }
  });

  return Array.from(changedFields).sort();
}

async function getProjectStateAtTimestamp(id, timestamp) {
  const result = await pool.query(
    `SELECT * FROM audit_events 
     WHERE entity_type = $1 AND entity_id = $2 AND timestamp <= $3 
     ORDER BY timestamp ASC`,
    [ENTITY_TYPE, id, timestamp]
  );

  if (result.rows.length === 0) {
    const project = await getProject(id);
    if (!project) {
      return null;
    }
    if (project.created_at <= timestamp) {
      return project;
    }
    return null;
  }

  let state = {};
  let wasDeleted = false;

  for (const event of result.rows) {
    if (event.action === 'create' || event.action === 'update') {
      if (event.diff) {
        Object.keys(event.diff).forEach((key) => {
          const newValue = event.diff[key].new;
          if (newValue === null) {
            delete state[key];
          } else {
            state[key] = newValue;
          }
        });
      }
    } else if (event.action === 'delete') {
      wasDeleted = true;
      break;
    }
  }

  if (wasDeleted) {
    return null;
  }

  return {
    id: id,
    data: state,
    reconstructed_at: timestamp,
  };
}

async function compareProjectStates(id, timestamp1, timestamp2) {
  const state1 = await getProjectStateAtTimestamp(id, timestamp1);
  const state2 = await getProjectStateAtTimestamp(id, timestamp2);

  if (!state1 && !state2) {
    return {
      timestamp1: timestamp1,
      timestamp2: timestamp2,
      state1: null,
      state2: null,
      diff: {},
    };
  }

  if (!state1) {
    return {
      timestamp1: timestamp1,
      timestamp2: timestamp2,
      state1: null,
      state2: state2.data,
      diff: state2.data,
    };
  }

  if (!state2) {
    return {
      timestamp1: timestamp1,
      timestamp2: timestamp2,
      state1: state1.data,
      state2: null,
      diff: Object.keys(state1.data).reduce((acc, key) => {
        acc[key] = { old: state1.data[key], new: null };
        return acc;
      }, {}),
    };
  }

  const diff = calculateDiff(state1.data, state2.data);

  return {
    timestamp1: timestamp1,
    timestamp2: timestamp2,
    state1: state1.data,
    state2: state2.data,
    diff: diff,
  };
}

module.exports = {
  createProject,
  updateProject,
  deleteProject,
  getProject,
  getProjectHistory,
  getChangedFields,
  getProjectStateAtTimestamp,
  compareProjectStates,
};

