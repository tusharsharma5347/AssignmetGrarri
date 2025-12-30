const express = require('express');
const router = express.Router();
const projectModel = require('../models/project');

router.post('/', async (req, res) => {
  try {
    const { id, data } = req.body;

    if (!id || typeof id !== 'string') {
      return res.status(400).json({ error: 'Project id is required and must be a string' });
    }

    if (!data || typeof data !== 'object') {
      return res.status(400).json({ error: 'Project data is required and must be an object' });
    }

    const existing = await projectModel.getProject(id);
    if (existing) {
      return res.status(409).json({ error: 'Project with this id already exists' });
    }

    const project = await projectModel.createProject(id, data);
    res.status(201).json(project);
  } catch (error) {
    console.error('Error creating project:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    if (!updateData || typeof updateData !== 'object') {
      return res.status(400).json({ error: 'Update data must be an object' });
    }

    const project = await projectModel.updateProject(id, updateData);
    res.json(project);
  } catch (error) {
    if (error.message === 'Project not found') {
      return res.status(404).json({ error: error.message });
    }
    console.error('Error updating project:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await projectModel.deleteProject(id);
    res.json({ message: 'Project deleted successfully' });
  } catch (error) {
    if (error.message === 'Project not found') {
      return res.status(404).json({ error: error.message });
    }
    console.error('Error deleting project:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id/history', async (req, res) => {
  try {
    const { id } = req.params;
    const history = await projectModel.getProjectHistory(id);
    res.json({ project_id: id, history });
  } catch (error) {
    console.error('Error fetching project history:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id/changed-fields', async (req, res) => {
  try {
    const { id } = req.params;
    const changedFields = await projectModel.getChangedFields(id);
    res.json({ project_id: id, changed_fields: changedFields });
  } catch (error) {
    console.error('Error fetching changed fields:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /projects/:id/state
 * Reconstruct project state at a given timestamp
 * Query param: timestamp (ISO8601 format)
 */
router.get('/:id/state', async (req, res) => {
  try {
    const { id } = req.params;
    const { timestamp } = req.query;

    if (!timestamp) {
      return res.status(400).json({ error: 'timestamp query parameter is required (ISO8601 format)' });
    }

    const timestampDate = new Date(timestamp);
    if (isNaN(timestampDate.getTime())) {
      return res.status(400).json({ error: 'Invalid timestamp format. Use ISO8601 format' });
    }

    const state = await projectModel.getProjectStateAtTimestamp(id, timestamp);
    if (state === null) {
      return res.status(404).json({ error: 'Project state not found at the given timestamp' });
    }

    res.json(state);
  } catch (error) {
    console.error('Error reconstructing project state:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id/compare', async (req, res) => {
  try {
    const { id } = req.params;
    const { timestamp1, timestamp2 } = req.query;

    if (!timestamp1 || !timestamp2) {
      return res.status(400).json({ error: 'Both timestamp1 and timestamp2 query parameters are required (ISO8601 format)' });
    }

    const timestamp1Date = new Date(timestamp1);
    const timestamp2Date = new Date(timestamp2);
    if (isNaN(timestamp1Date.getTime()) || isNaN(timestamp2Date.getTime())) {
      return res.status(400).json({ error: 'Invalid timestamp format. Use ISO8601 format' });
    }

    const comparison = await projectModel.compareProjectStates(id, timestamp1, timestamp2);
    res.json(comparison);
  } catch (error) {
    console.error('Error comparing project states:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

