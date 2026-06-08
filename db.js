const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const dbJsonPath = path.join(__dirname, 'data', 'db.json');

let pool = null;
let useMock = false;

// Initialize Database Connection
async function initializeDB() {
  const dbConfig = {
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'ewaste_db',
    connectionLimit: 10
  };

  try {
    // Try to connect to MySQL
    console.log(`[DB] Attempting to connect to MySQL database: ${dbConfig.database} on ${dbConfig.host}...`);
    pool = mysql.createPool(dbConfig);
    
    // Test connection
    const connection = await pool.getConnection();
    console.log('[DB] Live MySQL Database connected successfully!');
    connection.release();
    useMock = false;
  } catch (error) {
    console.warn('[DB WARNING] Live MySQL connection failed.');
    console.warn(`[DB WARNING] Error details: ${error.message}`);
    
    // Enable fallback by default if the DB_FALLBACK env variable is not explicitly disabled
    if (process.env.DB_FALLBACK === 'true' || process.env.DB_FALLBACK === undefined) {
      console.log(`[DB] Fallback is enabled. Initializing local file-based database: ${dbJsonPath}`);
      if (!fs.existsSync(dbJsonPath)) {
        console.error(`[DB ERROR] Mock file not found at ${dbJsonPath}. Please make sure it is seeded.`);
        throw new Error('No database available');
      }
      useMock = true;
      console.log('[DB] Running in fallback mock database mode using local JSON data.');
    } else {
      console.error('[DB ERROR] Database connection failed and fallback is disabled. Exiting.');
      throw error;
    }
  }
}

// JSON Database Helper Utilities
function readMockData() {
  try {
    const rawData = fs.readFileSync(dbJsonPath, 'utf8');
    return JSON.parse(rawData);
  } catch (err) {
    console.error('[DB ERROR] Error reading mock JSON file:', err.message);
    return { users: [], centers: [], items: [], collections: [], recycling: [] };
  }
}

function writeMockData(data) {
  try {
    fs.writeFileSync(dbJsonPath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('[DB ERROR] Error writing to mock JSON file:', err.message);
  }
}

// ==========================================
// USER OPERATIONS
// ==========================================
async function getUsers() {
  if (useMock) {
    return readMockData().users;
  } else {
    const [rows] = await pool.query('SELECT * FROM Users ORDER BY user_id DESC');
    return rows;
  }
}

async function getUserById(id) {
  const userId = Number(id);
  if (useMock) {
    const data = readMockData();
    return data.users.find(u => u.user_id === userId) || null;
  } else {
    const [rows] = await pool.query('SELECT * FROM Users WHERE user_id = ?', [userId]);
    return rows[0] || null;
  }
}

async function addUser(userData) {
  const { name, address, phone, email } = userData;
  if (!name || !email) throw new Error('Name and Email are required.');

  if (useMock) {
    const data = readMockData();
    // Validate unique email
    if (data.users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
      throw new Error(`Email ${email} is already registered.`);
    }
    const newId = data.users.reduce((max, u) => u.user_id > max ? u.user_id : max, 0) + 1;
    const newUser = { user_id: newId, name, address, phone, email };
    data.users.push(newUser);
    writeMockData(data);
    return { user_id: newId };
  } else {
    const [result] = await pool.query(
      'INSERT INTO Users (name, address, phone, email) VALUES (?, ?, ?, ?)',
      [name, address, phone, email]
    );
    return { user_id: result.insertId };
  }
}

async function updateUser(id, userData) {
  const userId = Number(id);
  const { name, address, phone, email } = userData;
  if (!name || !email) throw new Error('Name and Email are required.');

  if (useMock) {
    const data = readMockData();
    const userIndex = data.users.findIndex(u => u.user_id === userId);
    if (userIndex === -1) throw new Error('User not found.');
    
    // Validate email uniqueness excluding current user
    if (data.users.some(u => u.user_id !== userId && u.email.toLowerCase() === email.toLowerCase())) {
      throw new Error(`Email ${email} is already in use by another user.`);
    }

    data.users[userIndex] = { ...data.users[userIndex], name, address, phone, email };
    writeMockData(data);
    return true;
  } else {
    await pool.query(
      'UPDATE Users SET name = ?, address = ?, phone = ?, email = ? WHERE user_id = ?',
      [name, address, phone, email, userId]
    );
    return true;
  }
}

async function deleteUser(id) {
  const userId = Number(id);
  if (useMock) {
    const data = readMockData();
    
    // Enforce foreign key constraints
    const hasCollections = data.collections.some(c => c.user_id === userId);
    if (hasCollections) {
      throw new Error('Cannot delete user: User has associated e-waste collection records.');
    }

    const userIndex = data.users.findIndex(u => u.user_id === userId);
    if (userIndex === -1) throw new Error('User not found.');
    data.users.splice(userIndex, 1);
    writeMockData(data);
    return true;
  } else {
    try {
      await pool.query('DELETE FROM Users WHERE user_id = ?', [userId]);
      return true;
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        throw new Error('Cannot delete user: User has associated e-waste collection records.');
      }
      throw err;
    }
  }
}

async function getUserCollectionHistory(id) {
  const userId = Number(id);
  if (useMock) {
    const data = readMockData();
    const user = data.users.find(u => u.user_id === userId);
    if (!user) throw new Error('User not found.');

    const userCollections = data.collections
      .filter(c => c.user_id === userId)
      .map(c => {
        const center = data.centers.find(cnt => cnt.center_id === c.center_id) || {};
        const item = data.items.find(itm => itm.item_id === c.item_id) || {};
        return {
          collection_id: c.collection_id,
          collection_date: c.collection_date,
          quantity: c.quantity,
          center_name: center.center_name || 'Unknown Center',
          item_name: item.item_name || 'Unknown Item',
          category: item.category || 'Unknown Category',
          weight: item.weight || 0,
          total_weight: Number((c.quantity * (item.weight || 0)).toFixed(2))
        };
      })
      .sort((a, b) => new Date(b.collection_date) - new Date(a.collection_date));
    return userCollections;
  } else {
    const [rows] = await pool.query(
      `SELECT c.collection_id, c.collection_date, c.quantity, 
              cc.center_name, i.item_name, i.category, i.weight,
              (c.quantity * i.weight) AS total_weight
       FROM Collection_Records c
       JOIN Collection_Centers cc ON c.center_id = cc.center_id
       JOIN E_Waste_Items i ON c.item_id = i.item_id
       WHERE c.user_id = ?
       ORDER BY c.collection_date DESC`,
      [userId]
    );
    return rows;
  }
}

// ==========================================
// CENTER OPERATIONS
// ==========================================
async function getCenters() {
  if (useMock) {
    return readMockData().centers;
  } else {
    const [rows] = await pool.query('SELECT * FROM Collection_Centers ORDER BY center_id DESC');
    return rows;
  }
}

async function getCenterById(id) {
  const centerId = Number(id);
  if (useMock) {
    const data = readMockData();
    return data.centers.find(c => c.center_id === centerId) || null;
  } else {
    const [rows] = await pool.query('SELECT * FROM Collection_Centers WHERE center_id = ?', [centerId]);
    return rows[0] || null;
  }
}

async function addCenter(centerData) {
  const { center_name, location, contact_number } = centerData;
  if (!center_name || !location) throw new Error('Center Name and Location are required.');

  if (useMock) {
    const data = readMockData();
    const newId = data.centers.reduce((max, c) => c.center_id > max ? c.center_id : max, 0) + 1;
    const newCenter = { center_id: newId, center_name, location, contact_number };
    data.centers.push(newCenter);
    writeMockData(data);
    return { center_id: newId };
  } else {
    const [result] = await pool.query(
      'INSERT INTO Collection_Centers (center_name, location, contact_number) VALUES (?, ?, ?)',
      [center_name, location, contact_number]
    );
    return { center_id: result.insertId };
  }
}

async function updateCenter(id, centerData) {
  const centerId = Number(id);
  const { center_name, location, contact_number } = centerData;
  if (!center_name || !location) throw new Error('Center Name and Location are required.');

  if (useMock) {
    const data = readMockData();
    const index = data.centers.findIndex(c => c.center_id === centerId);
    if (index === -1) throw new Error('Collection Center not found.');
    data.centers[index] = { ...data.centers[index], center_name, location, contact_number };
    writeMockData(data);
    return true;
  } else {
    await pool.query(
      'UPDATE Collection_Centers SET center_name = ?, location = ?, contact_number = ? WHERE center_id = ?',
      [center_name, location, contact_number, centerId]
    );
    return true;
  }
}

async function deleteCenter(id) {
  const centerId = Number(id);
  if (useMock) {
    const data = readMockData();
    
    // Foreign key check
    const hasCollections = data.collections.some(c => c.center_id === centerId);
    const hasRecycling = data.recycling.some(r => r.center_id === centerId);
    if (hasCollections || hasRecycling) {
      throw new Error('Cannot delete collection center: It has associated collection or recycling records.');
    }

    const index = data.centers.findIndex(c => c.center_id === centerId);
    if (index === -1) throw new Error('Collection Center not found.');
    data.centers.splice(index, 1);
    writeMockData(data);
    return true;
  } else {
    try {
      await pool.query('DELETE FROM Collection_Centers WHERE center_id = ?', [centerId]);
      return true;
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        throw new Error('Cannot delete collection center: It has associated collection or recycling records.');
      }
      throw err;
    }
  }
}

// ==========================================
// ITEM OPERATIONS
// ==========================================
async function getItems() {
  if (useMock) {
    return readMockData().items;
  } else {
    const [rows] = await pool.query('SELECT * FROM E_Waste_Items ORDER BY item_id DESC');
    return rows;
  }
}

async function getItemById(id) {
  const itemId = Number(id);
  if (useMock) {
    const data = readMockData();
    return data.items.find(i => i.item_id === itemId) || null;
  } else {
    const [rows] = await pool.query('SELECT * FROM E_Waste_Items WHERE item_id = ?', [itemId]);
    return rows[0] || null;
  }
}

async function addItem(itemData) {
  const { item_name, category, weight } = itemData;
  const itemWeight = Number(weight);
  if (!item_name || !category || isNaN(itemWeight) || itemWeight <= 0) {
    throw new Error('Item Name, Category, and positive numeric Weight are required.');
  }

  if (useMock) {
    const data = readMockData();
    const newId = data.items.reduce((max, i) => i.item_id > max ? i.item_id : max, 0) + 1;
    const newItem = { item_id: newId, item_name, category, weight: itemWeight };
    data.items.push(newItem);
    writeMockData(data);
    return { item_id: newId };
  } else {
    const [result] = await pool.query(
      'INSERT INTO E_Waste_Items (item_name, category, weight) VALUES (?, ?, ?)',
      [item_name, category, itemWeight]
    );
    return { item_id: result.insertId };
  }
}

async function updateItem(id, itemData) {
  const itemId = Number(id);
  const { item_name, category, weight } = itemData;
  const itemWeight = Number(weight);
  if (!item_name || !category || isNaN(itemWeight) || itemWeight <= 0) {
    throw new Error('Item Name, Category, and positive numeric Weight are required.');
  }

  if (useMock) {
    const data = readMockData();
    const index = data.items.findIndex(i => i.item_id === itemId);
    if (index === -1) throw new Error('E-waste item not found.');
    data.items[index] = { ...data.items[index], item_name, category, weight: itemWeight };
    writeMockData(data);
    return true;
  } else {
    await pool.query(
      'UPDATE E_Waste_Items SET item_name = ?, category = ?, weight = ? WHERE item_id = ?',
      [item_name, category, itemWeight, itemId]
    );
    return true;
  }
}

async function deleteItem(id) {
  const itemId = Number(id);
  if (useMock) {
    const data = readMockData();
    
    // Foreign key check
    const hasCollections = data.collections.some(c => c.item_id === itemId);
    const hasRecycling = data.recycling.some(r => r.item_id === itemId);
    if (hasCollections || hasRecycling) {
      throw new Error('Cannot delete e-waste item: It has associated collection or recycling records.');
    }

    const index = data.items.findIndex(i => i.item_id === itemId);
    if (index === -1) throw new Error('E-waste item not found.');
    data.items.splice(index, 1);
    writeMockData(data);
    return true;
  } else {
    try {
      await pool.query('DELETE FROM E_Waste_Items WHERE item_id = ?', [itemId]);
      return true;
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        throw new Error('Cannot delete e-waste item: It has associated collection or recycling records.');
      }
      throw err;
    }
  }
}

// ==========================================
// COLLECTION RECORDS MODULE
// ==========================================
async function getCollections() {
  if (useMock) {
    const data = readMockData();
    return data.collections.map(c => {
      const user = data.users.find(u => u.user_id === c.user_id) || {};
      const center = data.centers.find(cnt => cnt.center_id === c.center_id) || {};
      const item = data.items.find(itm => itm.item_id === c.item_id) || {};
      return {
        ...c,
        user_name: user.name || 'Unknown User',
        center_name: center.center_name || 'Unknown Center',
        item_name: item.item_name || 'Unknown Item',
        category: item.category || 'Unknown Category',
        weight: item.weight || 0,
        total_weight: Number((c.quantity * (item.weight || 0)).toFixed(2))
      };
    }).sort((a, b) => new Date(b.collection_date) - new Date(a.collection_date));
  } else {
    const [rows] = await pool.query(
      `SELECT c.*, u.name AS user_name, cc.center_name, i.item_name, i.category, i.weight,
              (c.quantity * i.weight) AS total_weight
       FROM Collection_Records c
       JOIN Users u ON c.user_id = u.user_id
       JOIN Collection_Centers cc ON c.center_id = cc.center_id
       JOIN E_Waste_Items i ON c.item_id = i.item_id
       ORDER BY c.collection_date DESC`
    );
    return rows;
  }
}

async function addCollection(colData) {
  const { user_id, center_id, item_id, collection_date, quantity } = colData;
  const uId = Number(user_id);
  const cId = Number(center_id);
  const iId = Number(item_id);
  const qty = Number(quantity);

  if (isNaN(uId) || isNaN(cId) || isNaN(iId) || !collection_date || isNaN(qty) || qty <= 0) {
    throw new Error('Valid User, Collection Center, E-Waste Item, Date, and positive Quantity are required.');
  }

  if (useMock) {
    const data = readMockData();
    // Validate FK existence
    if (!data.users.some(u => u.user_id === uId)) throw new Error('User does not exist.');
    if (!data.centers.some(c => c.center_id === cId)) throw new Error('Collection Center does not exist.');
    if (!data.items.some(i => i.item_id === iId)) throw new Error('E-Waste Item does not exist.');

    const newId = data.collections.reduce((max, c) => c.collection_id > max ? c.collection_id : max, 0) + 1;
    const newCol = {
      collection_id: newId,
      user_id: uId,
      center_id: cId,
      item_id: iId,
      collection_date,
      quantity: qty
    };
    data.collections.push(newCol);
    writeMockData(data);
    return { collection_id: newId };
  } else {
    const [result] = await pool.query(
      `INSERT INTO Collection_Records (user_id, center_id, item_id, collection_date, quantity)
       VALUES (?, ?, ?, ?, ?)`,
      [uId, cId, iId, collection_date, qty]
    );
    return { collection_id: result.insertId };
  }
}

async function updateCollection(id, colData) {
  const colId = Number(id);
  const { user_id, center_id, item_id, collection_date, quantity } = colData;
  const uId = Number(user_id);
  const cId = Number(center_id);
  const iId = Number(item_id);
  const qty = Number(quantity);

  if (isNaN(uId) || isNaN(cId) || isNaN(iId) || !collection_date || isNaN(qty) || qty <= 0) {
    throw new Error('Valid User, Collection Center, E-Waste Item, Date, and positive Quantity are required.');
  }

  if (useMock) {
    const data = readMockData();
    const index = data.collections.findIndex(c => c.collection_id === colId);
    if (index === -1) throw new Error('Collection Record not found.');

    if (!data.users.some(u => u.user_id === uId)) throw new Error('User does not exist.');
    if (!data.centers.some(c => c.center_id === cId)) throw new Error('Collection Center does not exist.');
    if (!data.items.some(i => i.item_id === iId)) throw new Error('E-Waste Item does not exist.');

    data.collections[index] = {
      collection_id: colId,
      user_id: uId,
      center_id: cId,
      item_id: iId,
      collection_date,
      quantity: qty
    };
    writeMockData(data);
    return true;
  } else {
    await pool.query(
      `UPDATE Collection_Records 
       SET user_id = ?, center_id = ?, item_id = ?, collection_date = ?, quantity = ?
       WHERE collection_id = ?`,
      [uId, cId, iId, collection_date, qty, colId]
    );
    return true;
  }
}

async function deleteCollection(id) {
  const colId = Number(id);
  if (useMock) {
    const data = readMockData();
    const index = data.collections.findIndex(c => c.collection_id === colId);
    if (index === -1) throw new Error('Collection Record not found.');
    data.collections.splice(index, 1);
    writeMockData(data);
    return true;
  } else {
    await pool.query('DELETE FROM Collection_Records WHERE collection_id = ?', [colId]);
    return true;
  }
}

// ==========================================
// RECYCLING RECORDS MODULE
// ==========================================
async function getRecycling() {
  if (useMock) {
    const data = readMockData();
    return data.recycling.map(r => {
      const center = data.centers.find(cnt => cnt.center_id === r.center_id) || {};
      const item = data.items.find(itm => itm.item_id === r.item_id) || {};
      return {
        ...r,
        center_name: center.center_name || 'Unknown Center',
        item_name: item.item_name || 'Unknown Item',
        category: item.category || 'Unknown Category'
      };
    }).sort((a, b) => new Date(b.recycling_date) - new Date(a.recycling_date));
  } else {
    const [rows] = await pool.query(
      `SELECT r.*, cc.center_name, i.item_name, i.category
       FROM Recycling_Records r
       JOIN Collection_Centers cc ON r.center_id = cc.center_id
       JOIN E_Waste_Items i ON r.item_id = i.item_id
       ORDER BY r.recycling_date DESC`
    );
    return rows;
  }
}

async function addRecycling(recData) {
  const { item_id, center_id, recycling_date, recycled_weight } = recData;
  const iId = Number(item_id);
  const cId = Number(center_id);
  const weight = Number(recycled_weight);

  if (isNaN(iId) || isNaN(cId) || !recycling_date || isNaN(weight) || weight <= 0) {
    throw new Error('Valid E-Waste Item, Collection Center, Date, and positive numeric Recycled Weight are required.');
  }

  if (useMock) {
    const data = readMockData();
    if (!data.items.some(i => i.item_id === iId)) throw new Error('E-Waste Item does not exist.');
    if (!data.centers.some(c => c.center_id === cId)) throw new Error('Collection Center does not exist.');

    const newId = data.recycling.reduce((max, r) => r.recycling_id > max ? r.recycling_id : max, 0) + 1;
    const newRec = {
      recycling_id: newId,
      item_id: iId,
      center_id: cId,
      recycling_date,
      recycled_weight: weight
    };
    data.recycling.push(newRec);
    writeMockData(data);
    return { recycling_id: newId };
  } else {
    const [result] = await pool.query(
      `INSERT INTO Recycling_Records (item_id, center_id, recycling_date, recycled_weight)
       VALUES (?, ?, ?, ?)`,
      [iId, cId, recycling_date, weight]
    );
    return { recycling_id: result.insertId };
  }
}

async function updateRecycling(id, recData) {
  const recId = Number(id);
  const { item_id, center_id, recycling_date, recycled_weight } = recData;
  const iId = Number(item_id);
  const cId = Number(center_id);
  const weight = Number(recycled_weight);

  if (isNaN(iId) || isNaN(cId) || !recycling_date || isNaN(weight) || weight <= 0) {
    throw new Error('Valid E-Waste Item, Collection Center, Date, and positive numeric Recycled Weight are required.');
  }

  if (useMock) {
    const data = readMockData();
    const index = data.recycling.findIndex(r => r.recycling_id === recId);
    if (index === -1) throw new Error('Recycling Record not found.');

    if (!data.items.some(i => i.item_id === iId)) throw new Error('E-Waste Item does not exist.');
    if (!data.centers.some(c => c.center_id === cId)) throw new Error('Collection Center does not exist.');

    data.recycling[index] = {
      recycling_id: recId,
      item_id: iId,
      center_id: cId,
      recycling_date,
      recycled_weight: weight
    };
    writeMockData(data);
    return true;
  } else {
    await pool.query(
      `UPDATE Recycling_Records 
       SET item_id = ?, center_id = ?, recycling_date = ?, recycled_weight = ?
       WHERE recycling_id = ?`,
      [iId, cId, recycling_date, weight, recId]
    );
    return true;
  }
}

async function deleteRecycling(id) {
  const recId = Number(id);
  if (useMock) {
    const data = readMockData();
    const index = data.recycling.findIndex(r => r.recycling_id === recId);
    if (index === -1) throw new Error('Recycling Record not found.');
    data.recycling.splice(index, 1);
    writeMockData(data);
    return true;
  } else {
    await pool.query('DELETE FROM Recycling_Records WHERE recycling_id = ?', [recId]);
    return true;
  }
}

// ==========================================
// DASHBOARD STATISTICS
// ==========================================
async function getDashboardStats() {
  if (useMock) {
    const data = readMockData();
    
    // Calculate total collected weight
    let totalCollectedWeight = 0;
    data.collections.forEach(c => {
      const item = data.items.find(i => i.item_id === c.item_id);
      if (item) {
        totalCollectedWeight += c.quantity * item.weight;
      }
    });

    // Calculate total recycled weight
    const totalRecycledWeight = data.recycling.reduce((sum, r) => sum + r.recycled_weight, 0);

    // Format recent activities
    const activities = [];
    
    // Map collections
    data.collections.forEach(c => {
      const user = data.users.find(u => u.user_id === c.user_id) || { name: 'Someone' };
      const item = data.items.find(i => i.item_id === c.item_id) || { item_name: 'e-waste' };
      const center = data.centers.find(cnt => cnt.center_id === c.center_id) || { center_name: 'center' };
      
      activities.push({
        type: 'Collection',
        description: `${user.name} returned ${c.quantity}x ${item.item_name} at ${center.center_name}`,
        date: c.collection_date
      });
    });

    // Map recycling
    data.recycling.forEach(r => {
      const item = data.items.find(i => i.item_id === r.item_id) || { item_name: 'e-waste' };
      const center = data.centers.find(cnt => cnt.center_id === r.center_id) || { center_name: 'center' };
      
      activities.push({
        type: 'Recycling',
        description: `Recycled ${r.recycled_weight.toFixed(2)} kg of ${item.item_name} at ${center.center_name}`,
        date: r.recycling_date
      });
    });

    // Sort activities desc and slice top 5
    const recentActivities = activities
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5);

    return {
      totalUsers: data.users.length,
      totalCenters: data.centers.length,
      totalCollectedWeight: Number(totalCollectedWeight.toFixed(2)),
      totalRecycledWeight: Number(totalRecycledWeight.toFixed(2)),
      recentActivities
    };
  } else {
    // 1. Total Users
    const [[{ userCount }]] = await pool.query('SELECT COUNT(*) AS userCount FROM Users');
    // 2. Total Centers
    const [[{ centerCount }]] = await pool.query('SELECT COUNT(*) AS centerCount FROM Collection_Centers');
    // 3. Total Collected Weight
    const [[{ collectedWeight }]] = await pool.query(
      `SELECT SUM(c.quantity * i.weight) AS collectedWeight 
       FROM Collection_Records c 
       JOIN E_Waste_Items i ON c.item_id = i.item_id`
    );
    // 4. Total Recycled Weight
    const [[{ recycledWeight }]] = await pool.query('SELECT SUM(recycled_weight) AS recycledWeight FROM Recycling_Records');
    
    // 5. Recent Activities (Union of top 5 collections and top 5 recycling sorted by date)
    const [recentActivities] = await pool.query(
      `SELECT 'Collection' AS type, 
              CONCAT(u.name, ' returned ', c.quantity, 'x ', i.item_name, ' at ', cc.center_name) AS description,
              c.collection_date AS date
       FROM Collection_Records c
       JOIN Users u ON c.user_id = u.user_id
       JOIN E_Waste_Items i ON c.item_id = i.item_id
       JOIN Collection_Centers cc ON c.center_id = cc.center_id
       
       UNION ALL
       
       SELECT 'Recycling' AS type,
              CONCAT('Recycled ', r.recycled_weight, ' kg of ', i.item_name, ' at ', cc.center_name) AS description,
              r.recycling_date AS date
       FROM Recycling_Records r
       JOIN E_Waste_Items i ON r.item_id = i.item_id
       JOIN Collection_Centers cc ON r.center_id = cc.center_id
       
       ORDER BY date DESC
       LIMIT 5`
    );

    return {
      totalUsers: userCount || 0,
      totalCenters: centerCount || 0,
      totalCollectedWeight: Number(Number(collectedWeight || 0).toFixed(2)),
      totalRecycledWeight: Number(Number(recycledWeight || 0).toFixed(2)),
      recentActivities
    };
  }
}

// ==========================================
// REPORTS
// ==========================================
async function getReports() {
  if (useMock) {
    const data = readMockData();

    // 1. Total Collection by Center
    const collectionByCenterMap = {};
    data.centers.forEach(c => {
      collectionByCenterMap[c.center_id] = { center_name: c.center_name, total_weight: 0 };
    });
    data.collections.forEach(c => {
      const item = data.items.find(i => i.item_id === c.item_id);
      if (item && collectionByCenterMap[c.center_id]) {
        collectionByCenterMap[c.center_id].total_weight += c.quantity * item.weight;
      }
    });
    const collectionByCenter = Object.values(collectionByCenterMap)
      .map(item => ({ ...item, total_weight: Number(item.total_weight.toFixed(2)) }));

    // 2. Total Recycling by Center
    const recyclingByCenterMap = {};
    data.centers.forEach(c => {
      recyclingByCenterMap[c.center_id] = { center_name: c.center_name, total_weight: 0 };
    });
    data.recycling.forEach(r => {
      if (recyclingByCenterMap[r.center_id]) {
        recyclingByCenterMap[r.center_id].total_weight += r.recycled_weight;
      }
    });
    const recyclingByCenter = Object.values(recyclingByCenterMap)
      .map(item => ({ ...item, total_weight: Number(item.total_weight.toFixed(2)) }));

    // Helper to extract year-month
    const getYearMonth = (dateStr) => {
      // YYYY-MM-DD -> YYYY-MM
      return dateStr.substring(0, 7);
    };

    // 3 & 4. Monthly Collection and Recycling Statistics
    const monthlyStatsMap = {};
    
    // Aggregate collections monthly
    data.collections.forEach(c => {
      const ym = getYearMonth(c.collection_date);
      const item = data.items.find(i => i.item_id === c.item_id);
      if (item) {
        if (!monthlyStatsMap[ym]) monthlyStatsMap[ym] = { month: ym, collected: 0, recycled: 0 };
        monthlyStatsMap[ym].collected += c.quantity * item.weight;
      }
    });

    // Aggregate recycling monthly
    data.recycling.forEach(r => {
      const ym = getYearMonth(r.recycling_date);
      if (!monthlyStatsMap[ym]) monthlyStatsMap[ym] = { month: ym, collected: 0, recycled: 0 };
      monthlyStatsMap[ym].recycled += r.recycled_weight;
    });

    const monthlyTrends = Object.values(monthlyStatsMap)
      .map(stat => ({
        month: stat.month,
        collected: Number(stat.collected.toFixed(2)),
        recycled: Number(stat.recycled.toFixed(2))
      }))
      .sort((a, b) => a.month.localeCompare(b.month));

    // 5. User Contribution Reports
    const userContMap = {};
    data.users.forEach(u => {
      userContMap[u.user_id] = { name: u.name, email: u.email, total_weight: 0, total_collections: 0 };
    });
    data.collections.forEach(c => {
      const item = data.items.find(i => i.item_id === c.item_id);
      if (item && userContMap[c.user_id]) {
        userContMap[c.user_id].total_weight += c.quantity * item.weight;
        userContMap[c.user_id].total_collections += 1;
      }
    });
    const userContributions = Object.values(userContMap)
      .map(user => ({
        ...user,
        total_weight: Number(user.total_weight.toFixed(2))
      }))
      .sort((a, b) => b.total_weight - a.total_weight);

    return {
      collectionByCenter,
      recyclingByCenter,
      monthlyTrends,
      userContributions
    };
  } else {
    // 1. Total Collection by Center
    const [collectionByCenter] = await pool.query(
      `SELECT cc.center_name, COALESCE(SUM(c.quantity * i.weight), 0) AS total_weight
       FROM Collection_Centers cc
       LEFT JOIN Collection_Records c ON cc.center_id = c.center_id
       LEFT JOIN E_Waste_Items i ON c.item_id = i.item_id
       GROUP BY cc.center_id, cc.center_name`
    );

    // 2. Total Recycling by Center
    const [recyclingByCenter] = await pool.query(
      `SELECT cc.center_name, COALESCE(SUM(r.recycled_weight), 0) AS total_weight
       FROM Collection_Centers cc
       LEFT JOIN Recycling_Records r ON cc.center_id = r.center_id
       GROUP BY cc.center_id, cc.center_name`
    );

    // 3 & 4. Monthly Collection and Recycling Statistics (past 12 months)
    const [monthlyTrends] = await pool.query(
      `SELECT DATE_FORMAT(m.month_date, '%Y-%m') AS month,
              COALESCE(SUM(c_weight.collected), 0) AS collected,
              COALESCE(SUM(r_weight.recycled), 0) AS recycled
       FROM (
           -- Generate month list
           SELECT DISTINCT DATE_FORMAT(collection_date, '%Y-%m-01') AS month_date FROM Collection_Records
           UNION
           SELECT DISTINCT DATE_FORMAT(recycling_date, '%Y-%m-01') AS month_date FROM Recycling_Records
       ) m
       LEFT JOIN (
           SELECT DATE_FORMAT(collection_date, '%Y-%m-01') AS m_date, SUM(quantity * weight) AS collected
           FROM Collection_Records JOIN E_Waste_Items ON Collection_Records.item_id = E_Waste_Items.item_id
           GROUP BY m_date
       ) c_weight ON m.month_date = c_weight.m_date
       LEFT JOIN (
           SELECT DATE_FORMAT(recycling_date, '%Y-%m-01') AS m_date, SUM(recycled_weight) AS recycled
           FROM Recycling_Records
           GROUP BY m_date
       ) r_weight ON m.month_date = r_weight.m_date
       GROUP BY month
       ORDER BY month ASC`
    );

    // 5. User Contribution Reports
    const [userContributions] = await pool.query(
      `SELECT u.name, u.email, 
              COALESCE(SUM(c.quantity * i.weight), 0) AS total_weight,
              COUNT(c.collection_id) AS total_collections
       FROM Users u
       LEFT JOIN Collection_Records c ON u.user_id = c.user_id
       LEFT JOIN E_Waste_Items i ON c.item_id = i.item_id
       GROUP BY u.user_id, u.name, u.email
       ORDER BY total_weight DESC`
    );

    return {
      collectionByCenter: collectionByCenter.map(r => ({ ...r, total_weight: Number(r.total_weight) })),
      recyclingByCenter: recyclingByCenter.map(r => ({ ...r, total_weight: Number(r.total_weight) })),
      monthlyTrends: monthlyTrends.map(r => ({ ...r, collected: Number(r.collected), recycled: Number(r.recycled) })),
      userContributions: userContributions.map(r => ({ ...r, total_weight: Number(r.total_weight) }))
    };
  }
}

module.exports = {
  initializeDB,
  getUsers,
  getUserById,
  addUser,
  updateUser,
  deleteUser,
  getUserCollectionHistory,
  getCenters,
  getCenterById,
  addCenter,
  updateCenter,
  deleteCenter,
  getItems,
  getItemById,
  addItem,
  updateItem,
  deleteItem,
  getCollections,
  addCollection,
  updateCollection,
  deleteCollection,
  getRecycling,
  addRecycling,
  updateRecycling,
  deleteRecycling,
  getDashboardStats,
  getReports,
  isMock: () => useMock
};
