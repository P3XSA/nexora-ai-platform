const path = require('path');
const express = require('express');
const cors = require('cors');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const db = require('./db');
const marketplaceRoutes = require('./routes/marketplace');
const workflowRoutes = require('./routes/workflow');
const reportsRoutes = require('./routes/reports');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use('/api', marketplaceRoutes);
app.use('/api', workflowRoutes);
app.use('/api/reports', reportsRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error('[API Error]', err.message);
  const status = err.statusCode || 500;
  res.status(status).json({ error: err.message || 'Internal Server Error' });
});

// SPA fallback for direct page reloads
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

async function start() {
  await db.init();
  app.listen(PORT, () => {
    console.log(`Nexora AI Platform running at http://localhost:${PORT}`);
    console.log(`Database Engine: ${db.engine.toUpperCase()} — ${db.initNote}`);
  });
}

start().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
