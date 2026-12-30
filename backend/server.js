require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('./config/db');

const app = express();
const port = process.env.PORT || 4000;
const jwtSecret = process.env.JWT_SECRET || 'development-only-secret-change-me';

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json());

const bases = [
  { id: 1, name: 'Fort Alpha', location: 'North Sector' },
  { id: 2, name: 'Base Bravo', location: 'Central Sector' },
  { id: 3, name: 'Camp Delta', location: 'South Sector' },
];

const equipmentTypes = [
  { id: 1, name: 'M4 Carbine', category: 'WEAPON' },
  { id: 2, name: 'Humvee', category: 'VEHICLE' },
  { id: 3, name: '5.56mm Ammunition', category: 'AMMUNITION' },
];

const users = [
  { id: 1, username: 'admin', passwordHash: '', role: 'ADMIN', baseId: null },
  { id: 2, username: 'commander', passwordHash: '', role: 'BASE_COMMANDER', baseId: 1 },
  { id: 3, username: 'logistics', passwordHash: '', role: 'LOGISTICS_OFFICER', baseId: 1 },
];

const purchases = [
  { id: 1, baseId: 1, equipmentTypeId: 1, quantity: 25, createdAt: '2026-12-20T10:00:00Z', createdBy: 3 },
  { id: 2, baseId: 2, equipmentTypeId: 3, quantity: 500, createdAt: '2026-12-21T10:00:00Z', createdBy: 3 },
];

const transfers = [
  { id: 1, sourceBaseId: 1, destinationBaseId: 2, equipmentTypeId: 1, quantity: 8, status: 'COMPLETED', timestamp: '2026-12-22T09:30:00Z', initiatedBy: 3 },
];

const assignments = [
  { id: 1, baseId: 1, equipmentTypeId: 1, quantity: 12, personnel: 'Lt. A. Carter', purpose: 'Training exercise', createdAt: '2026-12-23T10:00:00Z', createdBy: 2 },
];

const expenditures = [
  { id: 1, baseId: 1, equipmentTypeId: 3, quantity: 300, reason: 'Field exercise', createdAt: '2026-12-24T10:00:00Z', createdBy: 2 },
];

const auditLogs = [
  { id: 1, userId: 1, action: 'SYSTEM', details: 'Asset management system initialized', createdAt: '2026-12-20T08:00:00Z' },
];

async function seedPasswords() {
  for (const user of users) {
    user.passwordHash = await bcrypt.hash('password', 10);
  }
}

function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    req.user = jwt.verify(header.slice(7), jwtSecret);
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient authorization' });
    }
    next();
  };
}

function effectiveBaseId(req) {
  if (req.user.role === 'BASE_COMMANDER' || req.user.role === 'LOGISTICS_OFFICER') {
    return req.user.baseId;
  }
  return req.query.baseId ? Number(req.query.baseId) : null;
}

function audit(userId, action, details) {
  auditLogs.unshift({
    id: auditLogs.length + 1,
    userId,
    action,
    details,
    createdAt: new Date().toISOString(),
  });
}

function positiveInteger(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: db ? 'postgresql-configured' : 'in-memory-demo' });
});

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  const user = users.find((item) => item.username === username);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: 'Invalid username or password' });
  }

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role, baseId: user.baseId },
    jwtSecret,
    { expiresIn: '8h' },
  );

  res.json({
    token,
    user: { id: user.id, username: user.username, role: user.role, baseId: user.baseId },
  });
});

app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

app.get('/api/bases', authenticate, (req, res) => {
  const visibleBases = req.user.role === 'ADMIN'
    ? bases
    : bases.filter((base) => base.id === req.user.baseId);
  res.json(visibleBases);
});

app.get('/api/equipment-types', authenticate, (req, res) => {
  res.json(equipmentTypes);
});

app.get('/api/dashboard', authenticate, (req, res) => {
  const baseId = effectiveBaseId(req);
  const equipmentTypeId = req.query.equipmentTypeId ? Number(req.query.equipmentTypeId) : null;
  const startDate = req.query.startDate ? new Date(req.query.startDate) : null;
  const endDate = req.query.endDate ? new Date(req.query.endDate) : null;

  const matchesScope = (record, baseField = 'baseId') =>
    (!baseId || record[baseField] === baseId) &&
    (!equipmentTypeId || record.equipmentTypeId === equipmentTypeId);

  const inRange = (record, dateField) => {
    if (!startDate && !endDate) return true;
    const date = new Date(record[dateField]);
    return (!startDate || date >= startDate) && (!endDate || date <= endDate);
  };

  const purchaseRows = purchases.filter((row) => matchesScope(row) && inRange(row, 'createdAt'));
  const transferRows = transfers.filter((row) =>
    (!equipmentTypeId || row.equipmentTypeId === equipmentTypeId) && inRange(row, 'timestamp'));
  const assignmentRows = assignments.filter((row) => matchesScope(row) && inRange(row, 'createdAt'));
  const expenditureRows = expenditures.filter((row) => matchesScope(row) && inRange(row, 'createdAt'));

  const transferIn = transferRows
    .filter((row) => !baseId || row.destinationBaseId === baseId)
    .reduce((sum, row) => sum + row.quantity, 0);
  const transferOut = transferRows
    .filter((row) => !baseId || row.sourceBaseId === baseId)
    .reduce((sum, row) => sum + row.quantity, 0);
  const totalPurchases = purchaseRows.reduce((sum, row) => sum + row.quantity, 0);
  const assigned = assignmentRows.reduce((sum, row) => sum + row.quantity, 0);
  const expended = expenditureRows.reduce((sum, row) => sum + row.quantity, 0);
  const openingBalance = baseId ? 140 : 420;
  const netMovement = totalPurchases + transferIn - transferOut;
  const closingBalance = openingBalance + netMovement - assigned - expended;

  res.json({
    openingBalance,
    purchases: totalPurchases,
    transfersIn: transferIn,
    transfersOut: transferOut,
    netMovement,
    assigned,
    expended,
    closingBalance,
  });
});

app.post('/api/purchases', authenticate, authorize('ADMIN', 'LOGISTICS_OFFICER'), (req, res) => {
  const baseId = req.user.role === 'ADMIN' ? Number(req.body.baseId) : req.user.baseId;
  const equipmentTypeId = Number(req.body.equipmentTypeId);
  const quantity = positiveInteger(req.body.quantity);
  if (!baseId || !equipmentTypeId || !quantity) {
    return res.status(400).json({ message: 'A valid base, equipment type, and quantity are required' });
  }

  const purchase = {
    id: purchases.length + 1,
    baseId,
    equipmentTypeId,
    quantity,
    createdAt: new Date().toISOString(),
    createdBy: req.user.id,
  };
  purchases.unshift(purchase);
  audit(req.user.id, 'PURCHASE', `Purchased ${quantity} units of equipment type #${equipmentTypeId} at base #${baseId}`);
  res.status(201).json(purchase);
});

app.get('/api/purchases', authenticate, (req, res) => {
  const baseId = effectiveBaseId(req);
  res.json(purchases.filter((row) => !baseId || row.baseId === baseId));
});

app.post('/api/transfers', authenticate, authorize('ADMIN', 'LOGISTICS_OFFICER'), (req, res) => {
  const sourceBaseId = req.user.role === 'ADMIN' ? Number(req.body.sourceBaseId) : req.user.baseId;
  const destinationBaseId = Number(req.body.destinationBaseId);
  const equipmentTypeId = Number(req.body.equipmentTypeId);
  const quantity = positiveInteger(req.body.quantity);

  if (!sourceBaseId || !destinationBaseId || !equipmentTypeId || !quantity) {
    return res.status(400).json({ message: 'Valid source, destination, equipment type, and quantity are required' });
  }
  if (sourceBaseId === destinationBaseId) {
    return res.status(400).json({ message: 'Source and destination bases must be different' });
  }

  const transfer = {
    id: transfers.length + 1,
    sourceBaseId,
    destinationBaseId,
    equipmentTypeId,
    quantity,
    status: 'COMPLETED',
    timestamp: new Date().toISOString(),
    initiatedBy: req.user.id,
  };
  transfers.unshift(transfer);
  audit(req.user.id, 'TRANSFER', `Transferred ${quantity} units of equipment type #${equipmentTypeId} from base #${sourceBaseId} to base #${destinationBaseId}`);
  res.status(201).json(transfer);
});

app.get('/api/transfers', authenticate, (req, res) => {
  const baseId = effectiveBaseId(req);
  res.json(transfers.filter((row) =>
    !baseId || row.sourceBaseId === baseId || row.destinationBaseId === baseId));
});

app.post('/api/assignments', authenticate, authorize('ADMIN', 'BASE_COMMANDER'), (req, res) => {
  const baseId = req.user.role === 'ADMIN' ? Number(req.body.baseId) : req.user.baseId;
  const equipmentTypeId = Number(req.body.equipmentTypeId);
  const quantity = positiveInteger(req.body.quantity);
  if (!baseId || !equipmentTypeId || !quantity || !req.body.personnel) {
    return res.status(400).json({ message: 'Valid base, equipment, quantity, and personnel are required' });
  }

  const assignment = {
    id: assignments.length + 1,
    baseId,
    equipmentTypeId,
    quantity,
    personnel: req.body.personnel,
    purpose: req.body.purpose || '',
    createdAt: new Date().toISOString(),
    createdBy: req.user.id,
  };
  assignments.unshift(assignment);
  audit(req.user.id, 'ASSIGNMENT', `Assigned ${quantity} units of equipment type #${equipmentTypeId} to ${req.body.personnel}`);
  res.status(201).json(assignment);
});

app.get('/api/assignments', authenticate, (req, res) => {
  const baseId = effectiveBaseId(req);
  res.json(assignments.filter((row) => !baseId || row.baseId === baseId));
});

app.post('/api/expenditures', authenticate, authorize('ADMIN', 'BASE_COMMANDER'), (req, res) => {
  const baseId = req.user.role === 'ADMIN' ? Number(req.body.baseId) : req.user.baseId;
  const equipmentTypeId = Number(req.body.equipmentTypeId);
  const quantity = positiveInteger(req.body.quantity);
  if (!baseId || !equipmentTypeId || !quantity || !req.body.reason) {
    return res.status(400).json({ message: 'Valid base, equipment, quantity, and reason are required' });
  }

  const expenditure = {
    id: expenditures.length + 1,
    baseId,
    equipmentTypeId,
    quantity,
    reason: req.body.reason,
    createdAt: new Date().toISOString(),
    createdBy: req.user.id,
  };
  expenditures.unshift(expenditure);
  audit(req.user.id, 'EXPENDITURE', `Expended ${quantity} units of equipment type #${equipmentTypeId}; reason: ${req.body.reason}`);
  res.status(201).json(expenditure);
});

app.get('/api/expenditures', authenticate, (req, res) => {
  const baseId = effectiveBaseId(req);
  res.json(expenditures.filter((row) => !baseId || row.baseId === baseId));
});

app.get('/api/audit', authenticate, authorize('ADMIN'), (req, res) => {
  res.json(auditLogs);
});

app.use((req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

seedPasswords().then(() => {
  app.listen(port, () => {
    console.log(`Military Asset API listening on http://localhost:${port}`);
  });
});
