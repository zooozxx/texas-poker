require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { router: authRouter } = require('./auth');
const setupSocketHandlers = require('./socket-handler');

const PORT = process.env.PORT || 3001;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';

// ── Express ───────────────────────────────────────────────────────────────────
const app = express();
app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
app.use(express.json());

// Health check
app.get('/health', (req, res) => res.json({ ok: true, ts: Date.now() }));

// Auth routes
app.use('/api/auth', authRouter);

// ── HTTP + Socket.io ──────────────────────────────────────────────────────────
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: CLIENT_ORIGIN,
    methods: ['GET', 'POST'],
    credentials: true
  },
  transports: ['websocket', 'polling']
});

setupSocketHandlers(io);

// ── Start ─────────────────────────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`[Server] Texas Hold'em server running on port ${PORT}`);
  console.log(`[Server] CORS origin: ${CLIENT_ORIGIN}`);
});
