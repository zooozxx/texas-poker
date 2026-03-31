/**
 * Socket.io event handler
 */

const jwt = require('jsonwebtoken');
const db = require('./db');
const roomManager = require('./room-manager');

const JWT_SECRET = process.env.JWT_SECRET || 'texas-poker-secret-change-in-prod';

/**
 * Authenticate socket via handshake token
 */
function authenticateSocket(socket, next) {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token;
  if (!token) return next(new Error('Authentication required'));

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return next(new Error('Invalid token'));
    socket.user = decoded;
    next();
  });
}

/**
 * Broadcast updated game state to everyone in the room
 */
function broadcastGameState(io, roomId) {
  const room = roomManager.getRoom(roomId);
  if (!room) return;

  // Send personalized state to each socket in the room
  const socketsInRoom = io.sockets.adapter.rooms.get(roomId);
  if (!socketsInRoom) return;

  for (const socketId of socketsInRoom) {
    const socket = io.sockets.sockets.get(socketId);
    if (socket && socket.user) {
      socket.emit('game:state', room.game.getPublicState(socket.user.id));
    }
  }
}

/**
 * Emit error to socket
 */
function emitError(socket, message) {
  socket.emit('error', { message });
}

function setupSocketHandlers(io) {
  // Auth middleware
  io.use(authenticateSocket);

  io.on('connection', (socket) => {
    console.log(`[Socket] Connected: ${socket.user.username} (${socket.id})`);
    let currentRoomId = null;

    // ── Room: List ─────────────────────────────────────────────────────
    socket.on('room:list', (callback) => {
      const rooms = roomManager.listRooms();
      if (typeof callback === 'function') callback({ rooms });
      else socket.emit('room:list', { rooms });
    });

    // ── Room: Create ──────────────────────────────────────────────────
    socket.on('room:create', (data, callback) => {
      const user = db.prepare('SELECT id, username, chips FROM users WHERE id = ?').get(socket.user.id);
      if (!user) return emitError(socket, 'User not found');

      const room = roomManager.createRoom(user.id, user.username, {
        name: data?.name,
        maxPlayers: data?.maxPlayers,
        smallBlind: data?.smallBlind,
        bigBlind: data?.bigBlind
      });

      // Auto-join
      const joinResult = room.game.addPlayer(user.id, user.username, user.chips);
      if (joinResult.error) {
        roomManager.deleteRoom(room.id);
        return emitError(socket, joinResult.error);
      }

      currentRoomId = room.id;
      socket.join(room.id);
      socket.emit('room:joined', { roomId: room.id, roomName: room.name });
      broadcastGameState(io, room.id);

      if (typeof callback === 'function') callback({ ok: true, roomId: room.id });
    });

    // ── Room: Join ────────────────────────────────────────────────────
    socket.on('room:join', (data, callback) => {
      const { roomId } = data || {};
      if (!roomId) return emitError(socket, 'roomId required');

      const user = db.prepare('SELECT id, username, chips FROM users WHERE id = ?').get(socket.user.id);
      if (!user) return emitError(socket, 'User not found');

      if (currentRoomId) {
        roomManager.leaveRoom(currentRoomId, user.id);
        socket.leave(currentRoomId);
        io.to(currentRoomId).emit('room:playerLeft', { playerId: user.id, username: user.username });
        broadcastGameState(io, currentRoomId);
      }

      const result = roomManager.joinRoom(roomId, user.id, user.username, user.chips);
      if (result.error) return emitError(socket, result.error);

      currentRoomId = roomId;
      socket.join(roomId);

      const room = roomManager.getRoom(roomId);
      socket.emit('room:joined', { roomId, roomName: room?.name });
      io.to(roomId).emit('room:playerJoined', { playerId: user.id, username: user.username });
      broadcastGameState(io, roomId);

      if (typeof callback === 'function') callback({ ok: true });
    });

    // ── Room: Leave ───────────────────────────────────────────────────
    socket.on('room:leave', () => {
      if (!currentRoomId) return;
      const userId = socket.user.id;
      roomManager.leaveRoom(currentRoomId, userId);
      socket.leave(currentRoomId);
      io.to(currentRoomId).emit('room:playerLeft', { playerId: userId, username: socket.user.username });
      broadcastGameState(io, currentRoomId);
      currentRoomId = null;
    });

    // ── Game: Start ───────────────────────────────────────────────────
    socket.on('game:start', (_, callback) => {
      if (!currentRoomId) return emitError(socket, 'Not in a room');
      const room = roomManager.getRoom(currentRoomId);
      if (!room) return emitError(socket, 'Room not found');
      if (room.ownerId !== socket.user.id) return emitError(socket, 'Only room owner can start');

      const result = room.game.startHand();
      if (result.error) return emitError(socket, result.error);

      io.to(currentRoomId).emit('game:started', { stage: result.stage });
      broadcastGameState(io, currentRoomId);

      if (typeof callback === 'function') callback({ ok: true });
    });

    // ── Game: Action ──────────────────────────────────────────────────
    socket.on('game:action', (data, callback) => {
      if (!currentRoomId) return emitError(socket, 'Not in a room');
      const room = roomManager.getRoom(currentRoomId);
      if (!room) return emitError(socket, 'Room not found');

      const { action, amount } = data || {};
      const userId = socket.user.id;
      let result;

      switch (action) {
        case 'fold':   result = room.game.fold(userId); break;
        case 'check':  result = room.game.check(userId); break;
        case 'call':   result = room.game.call(userId); break;
        case 'raise':  result = room.game.raise(userId, Number(amount)); break;
        case 'allin':  result = room.game.allIn(userId); break;
        default:
          return emitError(socket, 'Unknown action');
      }

      if (result.error) {
        if (typeof callback === 'function') return callback({ error: result.error });
        return emitError(socket, result.error);
      }

      // If showdown, persist chip changes
      if (result.stage === 'showdown') {
        for (const p of result.players) {
          db.prepare('UPDATE users SET chips = ? WHERE id = ?').run(p.chips, p.id);
        }
        io.to(currentRoomId).emit('game:showdown', result);
      }

      broadcastGameState(io, currentRoomId);
      if (typeof callback === 'function') callback({ ok: true });
    });

    // ── Game: State request ───────────────────────────────────────────
    socket.on('game:getState', (_, callback) => {
      if (!currentRoomId) return;
      const room = roomManager.getRoom(currentRoomId);
      if (!room) return;
      const state = room.game.getPublicState(socket.user.id);
      if (typeof callback === 'function') callback(state);
      else socket.emit('game:state', state);
    });

    // ── Chat ──────────────────────────────────────────────────────────
    socket.on('chat:message', (data) => {
      if (!currentRoomId) return;
      const text = String(data?.text || '').trim().slice(0, 200);
      if (!text) return;
      io.to(currentRoomId).emit('chat:message', {
        playerId: socket.user.id,
        username: socket.user.username,
        text,
        ts: Date.now()
      });
    });

    // ── Disconnect ────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      console.log(`[Socket] Disconnected: ${socket.user.username}`);
      if (currentRoomId) {
        const room = roomManager.getRoom(currentRoomId);
        if (room) {
          room.game.markConnected(socket.user.id, false);
          io.to(currentRoomId).emit('room:playerLeft', {
            playerId: socket.user.id,
            username: socket.user.username
          });
          broadcastGameState(io, currentRoomId);
          // If no one left, clean up
          const connected = room.game.players.filter(p => p.connected);
          if (connected.length === 0) {
            roomManager.deleteRoom(currentRoomId);
          }
        }
      }
    });
  });
}

module.exports = setupSocketHandlers;
