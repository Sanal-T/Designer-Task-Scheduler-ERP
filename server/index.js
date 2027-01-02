const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const access = require('./services/access');
const usersRouter = require('./routes/users');
const tasksRouter = require('./routes/tasks');
const authRouter = require('./routes/auth');
const workTypesRouter = require('./routes/workTypes');
const accountsRouter = require('./routes/accounts');
const sourcingRouter = require('./routes/sourcing');
const workReportsRouter = require('./routes/workReports');
const employeeProfilesRouter = require('./routes/employeeProfiles');
const schedulesRouter = require('./routes/schedules');
const orgStructureRouter = require('./routes/orgStructure');
const complaintsRouter = require('./routes/complaints');
const enquiriesRouter = require('./routes/enquiries');
const { initAutoPauseScheduler } = require('./services/autoPauseService');
const { initAccountsReminderScheduler } = require('./services/accountsReminderService');
const localWhatsAppService = require('./services/localWhatsAppService');

const app = express();
const server = http.createServer(app);

// Trust proxy headers for accurate client IP detection (X-Forwarded-For)
app.set('trust proxy', process.env.TRUSTED_PROXY === '1' ? 1 : process.env.TRUSTED_PROXY || false);

// Enable CORS & Body Parser
const allowedOrigins = process.env.STAFF_ORIGINS?.split(',').map(value => value.trim()).filter(Boolean);
app.use(cors({ origin: allowedOrigins || '*' }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Socket.io initialization
const io = new Server(server, {
  cors: {
    origin: allowedOrigins || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

// Store io instance in app context so routes can access it
const notifications = access.events(io);
app.set('io', notifications);

// API Routes
app.use('/api/auth', require('./services/authLimit'));
app.use('/api', access.authorize);
if (access.enabled) io.use(access.socketAuth);
app.use('/api/users', usersRouter);
app.use('/api/tasks', tasksRouter);
app.use('/api/projects', require('./routes/projects'));
app.use('/api/auth', authRouter);
app.use('/api/work-types', workTypesRouter);
app.use('/api/accounts', accountsRouter);
app.use('/api/sourcing', sourcingRouter);
app.use('/api/work-reports', workReportsRouter);
app.use('/api/employee-profiles', employeeProfilesRouter);
app.use('/api/schedules', schedulesRouter);
app.use('/api/org-structure', orgStructureRouter);
app.use('/api/complaints', complaintsRouter);
app.use('/api/enquiries', enquiriesRouter);

// System Health Check Endpoint

app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    uptime_seconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'production'
  });
});

app.get('/api/ready', require('./services/readiness'));

// Socket.io connection logging
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);
  
  socket.on('join_designer_room', (userId) => {
    if (access.enabled && Number(userId) !== socket.data.staffId) return;
    socket.join(`designer_${userId}`);
    console.log(`Socket ${socket.id} joined room: designer_${userId}`);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

// Serve uploaded attachments & files (images, CAD, PDF, docs, archives, etc.)
const fs = require('fs');
const uploadsPath = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsPath)) {
  fs.mkdirSync(uploadsPath, { recursive: true });
}
app.use('/uploads', access.requireStaff, access.files, express.static(uploadsPath, {
  setHeaders(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Security-Policy', "script-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
  }
}));

// Serve frontend static assets if built
const clientBuildPath = path.join(__dirname, '../client/dist');
app.use(express.static(clientBuildPath, {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }
}));

// Fallback for single-page client app routing
app.use((req, res, next) => {
  if ((req.method === 'GET' || req.method === 'HEAD') && !req.path.startsWith('/api')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    return res.sendFile(path.join(clientBuildPath, 'index.html'), (err) => {
      if (err) {
        res.status(404).send('Frontend not built yet. Run "npm run build" inside client directory.');
      }
    });
  }
  next();
});

const PORT = process.env.PORT || 5050;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Designer Task Scheduler Server running on http://localhost:${PORT}`);
  if (process.env.SCHEDULER_BACKGROUND_JOBS === 'false') return;
  // Start daily 8:00 PM IST auto-pause scheduler & startup catch-up checker
  initAutoPauseScheduler(notifications);
  // Start automated Accounts Calendar WhatsApp reminder background service
  initAccountsReminderScheduler(notifications);
  // Start native local WhatsApp gateway (Baileys multi-device pairing)
  localWhatsAppService.startLocalWhatsApp(notifications);
});
