function calculateDiff(oldData, newData) {
  const diff = {};

  if (!oldData && !newData) return diff;
  if (!oldData) {
    for (const key in newData) {
      diff[key] = { old: null, new: newData[key] };
    }
    return diff;
  }
  if (!newData) {
    for (const key in oldData) {
      diff[key] = { old: oldData[key], new: null };
    }
    return diff;
  }

  const allKeys = new Set([...Object.keys(oldData), ...Object.keys(newData)]);

  for (const key of allKeys) {
    const oldValue = oldData[key];
    const newValue = newData[key];

    if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
      diff[key] = {
        old: oldValue !== undefined ? oldValue : null,
        new: newValue !== undefined ? newValue : null,
      };
    }
  }

  return diff;
}

function createAuditEvent(entityType, entityId, action, diff = null) {
  return {
    entity_type: entityType,
    entity_id: entityId,
    action: action,
    timestamp: new Date().toISOString(),
    diff: diff,
  };
}

module.exports = {
  calculateDiff,
  createAuditEvent,
};

