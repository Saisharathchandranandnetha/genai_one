import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';
import * as base44 from './base44.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
  },
  maxHttpBufferSize: 50 * 1024 * 1024, // 50MB
});

// In-memory store of tools
// Each tool: { id, title44, desc44, linkText44, url44, active44, schedule?: { showAt44?, hideAt44? }, submissionLinkText44?, submissionUrl44? }
let tools = [];
let nextId = 1;

// Serve static student and admin pages
app.use('/static', express.static(path.join(__dirname, 'public')));

// Root redirect
app.get('/', (req, res) => {
  res.redirect('/student');
});

// Student portal: returns HTML directly
app.get('/student', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'student.html'));
});

// Admin panel: secret path
app.get('/admin-12345', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Alias for admin panel at /admin for easier access
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Socket.IO for realtime
io.on('connection', (socket) => {
  // Send current active tools immediately
  socket.emit('tools:update', tools.filter(t => base44.decodeBool(t.active44)));
  // Also send full list to admin clients
  socket.emit('tools:adminAll', tools);

  // Admin commands
  socket.on('admin:createTool', (payload) => {
    console.log('Received admin:createTool payload size:', JSON.stringify(payload).length);
    // Expect Base44 fields
    const newTool = {
      id: nextId++,
      title44: payload.title44,
      desc44: payload.desc44,
      linkText44: payload.linkText44,
      url44: payload.url44,
      active44: payload.active44,
      schedule: payload.schedule || null,
      submissionLinkText44: payload.submissionLinkText44 || null,
      submissionUrl44: payload.submissionUrl44 || null,
      image44: payload.image44 || null,
    };
    tools.push(newTool);
    broadcastActiveTools();
  });

  socket.on('admin:deleteTool', (payload) => {
    const id = payload.id;
    tools = tools.filter(t => t.id !== id);
    broadcastActiveTools();
  });

  socket.on('admin:setActive', ({ id, active44 }) => {
    const t = tools.find(t => t.id === id);
    if (t) {
      t.active44 = active44;
      broadcastActiveTools();
    }
  });

  socket.on('admin:schedule', ({ id, showAt44, hideAt44 }) => {
    const t = tools.find(t => t.id === id);
    if (t) {
      t.schedule = { showAt44: showAt44 || null, hideAt44: hideAt44 || null };
      applyScheduling();
      broadcastActiveTools();
    }
  });
});

function broadcastActiveTools() {
  const activeTools = tools.filter(t => base44.decodeBool(t.active44));
  io.emit('tools:update', activeTools);
  io.emit('tools:adminAll', tools);
}

function applyScheduling() {
  const nowMs = Date.now();
  tools.forEach(t => {
    if (t.schedule) {
      let shouldBeActive = base44.decodeBool(t.active44);
      if (t.schedule.showAt44) {
        const showAt = base44.decodeNumber(t.schedule.showAt44);
        if (nowMs >= showAt) shouldBeActive = true;
      }
      if (t.schedule.hideAt44) {
        const hideAt = base44.decodeNumber(t.schedule.hideAt44);
        if (nowMs >= hideAt) shouldBeActive = false;
      }
      t.active44 = base44.encodeBool(shouldBeActive);
    }
  });
}

// Periodically apply scheduling
setInterval(() => {
  applyScheduling();
  broadcastActiveTools();
}, 1000);

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
  console.log(`RISEGEN real-time server running on http://localhost:${PORT}`);
});
