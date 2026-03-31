/**
 * RoomManager - manages game rooms
 */

const { v4: uuidv4 } = require('uuid');
const PokerGame = require('./game/poker-game');

class RoomManager {
  constructor() {
    // Map<roomId, Room>
    this.rooms = new Map();
  }

  createRoom(ownerId, ownerName, options = {}) {
    const roomId = uuidv4().slice(0, 8).toUpperCase();
    const room = {
      id: roomId,
      name: options.name || `${ownerName}'s Room`,
      ownerId,
      maxPlayers: Math.min(Math.max(options.maxPlayers || 6, 2), 9),
      smallBlind: options.smallBlind || 10,
      bigBlind: options.bigBlind || 20,
      createdAt: Date.now(),
      game: new PokerGame(roomId, {
        smallBlind: options.smallBlind || 10,
        bigBlind: options.bigBlind || 20
      })
    };
    this.rooms.set(roomId, room);
    return room;
  }

  getRoom(roomId) {
    return this.rooms.get(roomId) || null;
  }

  deleteRoom(roomId) {
    this.rooms.delete(roomId);
  }

  listRooms() {
    return Array.from(this.rooms.values()).map(r => ({
      id: r.id,
      name: r.name,
      ownerId: r.ownerId,
      maxPlayers: r.maxPlayers,
      smallBlind: r.smallBlind,
      bigBlind: r.bigBlind,
      playerCount: r.game.players.length,
      stage: r.game.stage,
      createdAt: r.createdAt
    }));
  }

  joinRoom(roomId, playerId, username, chips) {
    const room = this.rooms.get(roomId);
    if (!room) return { error: 'Room not found' };
    if (room.game.players.length >= room.maxPlayers) return { error: 'Room is full' };
    return room.game.addPlayer(playerId, username, chips);
  }

  leaveRoom(roomId, playerId) {
    const room = this.rooms.get(roomId);
    if (!room) return;
    room.game.removePlayer(playerId);
    // Clean up empty rooms
    if (room.game.players.length === 0) {
      this.rooms.delete(roomId);
    }
  }
}

module.exports = new RoomManager();
