require('dotenv').config();
const express = require('express');
const projectsRouter = require('./routes/projects');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/projects', projectsRouter);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/', (req, res) => {
  res.json({
    message: 'Project Audit Service API',
    endpoints: {
      'POST /projects': 'Create a project',
      'PATCH /projects/:id': 'Update a project (partial)',
      'DELETE /projects/:id': 'Delete a project',
      'GET /projects/:id/history': 'Get full change history',
      'GET /projects/:id/changed-fields': 'Get all fields that ever changed',
      'GET /projects/:id/state?timestamp=<ISO8601>': 'Reconstruct state at timestamp',
      'GET /projects/:id/compare?timestamp1=<ISO8601>&timestamp2=<ISO8601>': 'Compare states between timestamps',
    },
  });
});

app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

module.exports = app;

