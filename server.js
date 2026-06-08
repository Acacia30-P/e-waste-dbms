const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const os = require('os');
const db = require('./db');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Serve static frontend files from 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// Root redirect to index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Helper wrapper to handle async router errors
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// ==========================================
// USER ROUTES
// ==========================================
app.get('/api/users', asyncHandler(async (req, res) => {
  const users = await db.getUsers();
  res.json(users);
}));

app.get('/api/users/:id', asyncHandler(async (req, res) => {
  const user = await db.getUserById(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
}));

app.post('/api/users', asyncHandler(async (req, res) => {
  const result = await db.addUser(req.body);
  res.status(201).json({ message: 'User added successfully', ...result });
}));

app.put('/api/users/:id', asyncHandler(async (req, res) => {
  await db.updateUser(req.params.id, req.body);
  res.json({ message: 'User updated successfully' });
}));

app.delete('/api/users/:id', asyncHandler(async (req, res) => {
  await db.deleteUser(req.params.id);
  res.json({ message: 'User deleted successfully' });
}));

app.get('/api/users/:id/history', asyncHandler(async (req, res) => {
  const history = await db.getUserCollectionHistory(req.params.id);
  res.json(history);
}));

// ==========================================
// CENTER ROUTES
// ==========================================
app.get('/api/centers', asyncHandler(async (req, res) => {
  const centers = await db.getCenters();
  res.json(centers);
}));

app.get('/api/centers/:id', asyncHandler(async (req, res) => {
  const center = await db.getCenterById(req.params.id);
  if (!center) return res.status(404).json({ error: 'Collection Center not found' });
  res.json(center);
}));

app.post('/api/centers', asyncHandler(async (req, res) => {
  const result = await db.addCenter(req.body);
  res.status(201).json({ message: 'Collection Center added successfully', ...result });
}));

app.put('/api/centers/:id', asyncHandler(async (req, res) => {
  await db.updateCenter(req.params.id, req.body);
  res.json({ message: 'Collection Center updated successfully' });
}));

app.delete('/api/centers/:id', asyncHandler(async (req, res) => {
  await db.deleteCenter(req.params.id);
  res.json({ message: 'Collection Center deleted successfully' });
}));

// ==========================================
// E-WASTE ITEM ROUTES
// ==========================================
app.get('/api/items', asyncHandler(async (req, res) => {
  const items = await db.getItems();
  res.json(items);
}));

app.get('/api/items/:id', asyncHandler(async (req, res) => {
  const item = await db.getItemById(req.params.id);
  if (!item) return res.status(404).json({ error: 'E-waste item not found' });
  res.json(item);
}));

app.post('/api/items', asyncHandler(async (req, res) => {
  const result = await db.addItem(req.body);
  res.status(201).json({ message: 'E-waste item added successfully', ...result });
}));

app.put('/api/items/:id', asyncHandler(async (req, res) => {
  await db.updateItem(req.params.id, req.body);
  res.json({ message: 'E-waste item updated successfully' });
}));

app.delete('/api/items/:id', asyncHandler(async (req, res) => {
  await db.deleteItem(req.params.id);
  res.json({ message: 'E-waste item deleted successfully' });
}));

// ==========================================
// COLLECTION RECORD ROUTES
// ==========================================
app.get('/api/collections', asyncHandler(async (req, res) => {
  const collections = await db.getCollections();
  res.json(collections);
}));

app.post('/api/collections', asyncHandler(async (req, res) => {
  const result = await db.addCollection(req.body);
  res.status(201).json({ message: 'Collection record added successfully', ...result });
}));

app.put('/api/collections/:id', asyncHandler(async (req, res) => {
  await db.updateCollection(req.params.id, req.body);
  res.json({ message: 'Collection record updated successfully' });
}));

app.delete('/api/collections/:id', asyncHandler(async (req, res) => {
  await db.deleteCollection(req.params.id);
  res.json({ message: 'Collection record deleted successfully' });
}));

// ==========================================
// RECYCLING RECORD ROUTES
// ==========================================
app.get('/api/recycling', asyncHandler(async (req, res) => {
  const recycling = await db.getRecycling();
  res.json(recycling);
}));

app.post('/api/recycling', asyncHandler(async (req, res) => {
  const result = await db.addRecycling(req.body);
  res.status(201).json({ message: 'Recycling record added successfully', ...result });
}));

app.put('/api/recycling/:id', asyncHandler(async (req, res) => {
  await db.updateRecycling(req.params.id, req.body);
  res.json({ message: 'Recycling record updated successfully' });
}));

app.delete('/api/recycling/:id', asyncHandler(async (req, res) => {
  await db.deleteRecycling(req.params.id);
  res.json({ message: 'Recycling record deleted successfully' });
}));

// ==========================================
// DASHBOARD & REPORTS ROUTES
// ==========================================
app.get('/api/dashboard/stats', asyncHandler(async (req, res) => {
  const stats = await db.getDashboardStats();
  // Include connection status for diagnostic overlay
  res.json({
    ...stats,
    databaseMode: db.isMock() ? 'Local JSON (Fallback)' : 'MySQL (Live)'
  });
}));

app.get('/api/reports', asyncHandler(async (req, res) => {
  const reports = await db.getReports();
  res.json(reports);
}));

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]', err.message);
  res.status(res.statusCode === 200 ? 500 : res.statusCode || 500).json({
    error: err.message || 'An unexpected database or server error occurred.'
  });
});

// Helper to get local network IP address
function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  for (const devName in interfaces) {
    const iface = interfaces[devName];
    for (let i = 0; i < iface.length; i++) {
      const alias = iface[i];
      if (alias.family === 'IPv4' && alias.address !== '127.0.0.1' && !alias.internal) {
        return alias.address;
      }
    }
  }
  return null;
}

// Initialize DB and start server
async function startServer() {
  try {
    await db.initializeDB();
    
    // Bind to '0.0.0.0' to allow access from local network devices
    app.listen(PORT, '0.0.0.0', () => {
      const localIp = getLocalIpAddress();
      console.log(`====================================================`);
      console.log(`E-Waste Management Server running on port ${PORT}`);
      console.log(`Access local web panel: http://localhost:${PORT}`);
      if (localIp) {
        console.log(`Access on local network: http://${localIp}:${PORT}`);
      } else {
        console.log(`Access on local network: Connect other devices via your Wi-Fi IP`);
      }
      console.log(`====================================================`);
    });
  } catch (error) {
    console.error('[CRITICAL] Server failed to start due to database initialization failure:', error.message);
    process.exit(1);
  }
}

startServer();
