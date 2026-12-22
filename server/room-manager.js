/**
 * Gestor de Salas Multijugador (Lobby LAN, Asientos, Bots, Reconexión y Chat Rápido)
 */
import crypto from "node:crypto";
import { VenezuelanDominoEngine } from "./domino-engine.js";

const BOT_NAMES = ["Bot Chamo", "Bot Pana", "Bot Catire", "Bot Gocho"];
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateRoomCode(existing) {
  for (let tries = 0; tries < 50; tries++) {
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(2).toString("hex").toUpperCase();
}

export class RoomManager {
  constructor(io) {
    this.io = io;
    this.rooms = new Map(); // code -> room
    this.socketToRoom = new Map(); // socket.id -> { code, seat, playerToken, isSpectator }
  }

  getPublicRoomsList() {
    const list = [];
    for (const room of this.rooms.values()) {
      const humanCount = room.seats.filter((s) => s && !s.isBot).length;
      const connectedCount = room.seats.filter((s) => s && !s.isBot && s.connected).length;
      if (connectedCount === 0 && room.status === "lobby") continue;
      list.push({
        code: room.code,
        hostName: room.hostName,
        maxPlayers: room.maxPlayers,
        targetScore: room.targetScore,
        status: room.status,
        humanCount,
        occupiedCount: room.seats.filter(Boolean).length,
        spectatorCount: room.spectators.size,
      });
    }
    return list;
  }

  broadcastLobbyList() {
    this.io.emit("lobby:rooms", this.getPublicRoomsList());
  }

  createRoom(socket, { playerName, maxPlayers = 4, targetScore = 100 }) {
    this.leaveCurrentRoom(socket);

    const cleanName = String(playerName || "Jugador").trim().slice(0, 18) || "Jugador";
    const count = Math.min(4, Math.max(2, Number(maxPlayers) || 4));
    const goal = [50, 100, 150, 200].includes(Number(targetScore)) ? Number(targetScore) : 100;

    const code = generateRoomCode(this.rooms);
    const playerToken = crypto.randomUUID();
    const seats = Array(count).fill(null);

    seats[0] = {
      seat: 0,
      name: cleanName,
      isBot: false,
      socketId: socket.id,
      playerToken,
      connected: true,
    };

    const room = {
      code,
      hostToken: playerToken,
      hostName: cleanName,
      maxPlayers: count,
      targetScore: goal,
      status: "lobby", // 'lobby' | 'playing'
      seats,
      spectators: new Map(), // socketId -> { name, socketId }
      engine: null,
      botTimer: null,
      cleanupTimer: null,
    };

    this.rooms.set(code, room);
    this.socketToRoom.set(socket.id, { code, seat: 0, playerToken });
    socket.join(code);

    this._emitRoomState(room);
    this.broadcastLobbyList();
    return { ok: true, code, seat: 0, playerToken };
  }

  joinRoom(socket, { code, playerName, playerToken }) {
    const cleanCode = String(code || "").trim().toUpperCase();
    const room = this.rooms.get(cleanCode);
    if (!room) {
      return { ok: false, reason: `No existe ninguna mesa con el código ${cleanCode}.` };
    }

    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    // 1. Intentar reconexión por playerToken (si el jugador refrescó el navegador)
    if (playerToken) {
      const existingIdx = room.seats.findIndex((s) => s && !s.isBot && s.playerToken === playerToken);
      if (existingIdx !== -1) {
        this.leaveCurrentRoom(socket);
        room.seats[existingIdx].socketId = socket.id;
        room.seats[existingIdx].connected = true;
        this.socketToRoom.set(socket.id, { code: cleanCode, seat: existingIdx, playerToken });
        socket.join(cleanCode);
        this._emitRoomState(room);
        this.broadcastLobbyList();
        return { ok: true, code: cleanCode, seat: existingIdx, playerToken, reconnected: true };
      }
    }

    // 2. Nuevo jugador entrando al lobby
    if (room.status !== "lobby") {
      // Si hay un humano desconectado, no lo reemplazamos sin token, pero informamos
      return { ok: false, reason: "La partida ya comenzó. Crea otra mesa o espera la siguiente." };
    }

    const freeSeat = room.seats.findIndex((s) => s === null);
    if (freeSeat === -1) {
      return { ok: false, reason: "La mesa ya está llena." };
    }

    this.leaveCurrentRoom(socket);

    const cleanName = String(playerName || `Jugador ${freeSeat + 1}`).trim().slice(0, 18) || `Jugador ${freeSeat + 1}`;
    const newToken = crypto.randomUUID();

    room.seats[freeSeat] = {
      seat: freeSeat,
      name: cleanName,
      isBot: false,
      socketId: socket.id,
      playerToken: newToken,
      connected: true,
    };

    this.socketToRoom.set(socket.id, { code: cleanCode, seat: freeSeat, playerToken: newToken, isSpectator: false });
    socket.join(cleanCode);

    this._emitRoomState(room);
    this.broadcastLobbyList();
    return { ok: true, code: cleanCode, seat: freeSeat, playerToken: newToken };
  }

  spectateRoom(socket, { code, playerName }) {
    const cleanCode = String(code || "").trim().toUpperCase();
    const room = this.rooms.get(cleanCode);
    if (!room) {
      return { ok: false, reason: `No existe ninguna mesa con el código ${cleanCode}.` };
    }

    this.leaveCurrentRoom(socket, { explicit: false });

    const cleanName = String(playerName || "Espectador").trim().slice(0, 18) || "Espectador";
    room.spectators.set(socket.id, { name: cleanName, socketId: socket.id });
    this.socketToRoom.set(socket.id, { code: cleanCode, seat: -1, playerToken: null, isSpectator: true });
    socket.join(cleanCode);

    this._emitRoomState(room);
    this.broadcastLobbyList();
    return { ok: true, code: cleanCode, isSpectator: true };
  }

  changeSeat(socket, targetSeat) {
    const info = this.socketToRoom.get(socket.id);
    if (!info) return { ok: false, reason: "No estás en una sala." };
    const room = this.rooms.get(info.code);
    if (!room || room.status !== "lobby") return { ok: false, reason: "Solo puedes cambiar de puesto antes de iniciar." };

    const idx = Number(targetSeat);
    if (idx < 0 || idx >= room.maxPlayers) return { ok: false, reason: "Asiento inválido." };
    if (room.seats[idx] !== null) return { ok: false, reason: "Ese puesto ya está ocupado." };

    const player = room.seats[info.seat];
    room.seats[info.seat] = null;
    player.seat = idx;
    room.seats[idx] = player;
    info.seat = idx;

    this._emitRoomState(room);
    return { ok: true, seat: idx };
  }

  startMatch(socket, { fillWithBots = true } = {}) {
    const info = this.socketToRoom.get(socket.id);
    if (!info) return { ok: false, reason: "No estás en una sala." };
    const room = this.rooms.get(info.code);
    if (!room) return { ok: false, reason: "Sala no encontrada." };
    if (room.hostToken !== info.playerToken) {
      return { ok: false, reason: "Solo el anfitrión puede iniciar la partida." };
    }
    if (room.status === "playing") return { ok: false, reason: "La partida ya está en curso." };

    // Verificar asientos vacíos
    const emptySeats = room.seats.filter((s) => s === null).length;
    if (emptySeats > 0 && !fillWithBots) {
      return { ok: false, reason: `Faltan ${emptySeats} jugadores para llenar la mesa.` };
    }

    let botIdx = 0;
    for (let i = 0; i < room.maxPlayers; i++) {
      if (room.seats[i] === null) {
        room.seats[i] = {
          seat: i,
          name: BOT_NAMES[botIdx++ % BOT_NAMES.length],
          isBot: true,
          socketId: null,
          playerToken: null,
          connected: true,
        };
      }
    }

    room.status = "playing";
    room.engine = new VenezuelanDominoEngine({
      players: room.seats.map((s) => ({ name: s.name, isBot: s.isBot })),
      targetScore: room.targetScore,
    });

    this._emitRoomState(room);
    this.broadcastLobbyList();
    this._scheduleBotIfNeeded(room);
    return { ok: true };
  }

  _resolveActor(socket, payload = {}) {
    let info = this.socketToRoom.get(socket.id);
    if (info) {
      const room = this.rooms.get(info.code);
      if (room) return { info, room };
    }

    // Auto-recuperación si el socket del jugador rotó (ej. microcorte Wi-Fi en celular)
    const code = String(payload?.code || "").trim().toUpperCase();
    const token = payload?.playerToken;
    if (code && token) {
      const room = this.rooms.get(code);
      if (room) {
        const seatIdx = room.seats.findIndex((s) => s && !s.isBot && s.playerToken === token);
        if (seatIdx !== -1) {
          room.seats[seatIdx].socketId = socket.id;
          room.seats[seatIdx].connected = true;
          info = { code, seat: seatIdx, playerToken: token };
          this.socketToRoom.set(socket.id, info);
          socket.join(code);
          return { info, room };
        }
      }
    }

    return { info: null, room: null };
  }

  syncRoom(socket, payload = {}) {
    const { room } = this._resolveActor(socket, payload);
    if (!room) return { ok: false, reason: "No estás en una sala." };
    this._emitRoomState(room);
    return { ok: true };
  }

  playTile(socket, payload = {}) {
    const { info, room } = this._resolveActor(socket, payload);
    if (!info || !room) return { ok: false, reason: "No estás en una sala. Recarga para reconectar." };
    if (info.isSpectator || info.seat < 0) return { ok: false, reason: "Estás en modo espectador." };
    if (!room.engine) return { ok: false, reason: "Partida no iniciada." };

    const { tileId, side } = payload;
    const res = room.engine.playTile(info.seat, Number(tileId), side);
    if (!res.ok) {
      console.warn(`[Room ${room.code}] playTile rechazado (seat=${info.seat}, tileId=${tileId}, side=${side}): ${res.reason}`);
      this._emitRoomState(room);
      return res;
    }

    this.io.to(room.code).emit("game:sfx", { type: "clack" });
    this._emitRoomState(room);
    this._scheduleBotIfNeeded(room);
    return { ok: true };
  }

  drawFromBoneyard(socket, payload = {}) {
    const { info, room } = this._resolveActor(socket, payload);
    if (!info || !room) return { ok: false, reason: "No estás en una sala." };
    if (info.isSpectator || info.seat < 0) return { ok: false, reason: "Estás en modo espectador." };
    if (!room.engine) return { ok: false, reason: "Partida no iniciada." };

    const res = room.engine.drawFromBoneyard(info.seat);
    if (!res.ok) return res;

    this.io.to(room.code).emit("game:sfx", { type: "draw" });
    this._emitRoomState(room);
    return { ok: true };
  }

  passTurn(socket, payload = {}) {
    const { info, room } = this._resolveActor(socket, payload);
    if (!info || !room) return { ok: false, reason: "No estás en una sala." };
    if (info.isSpectator || info.seat < 0) return { ok: false, reason: "Estás en modo espectador." };
    if (!room.engine) return { ok: false, reason: "Partida no iniciada." };

    const res = room.engine.passTurn(info.seat);
    if (!res.ok) return res;

    this.io.to(room.code).emit("game:sfx", { type: "knock" });
    this.io.to(room.code).emit("room:chat", {
      seat: info.seat,
      name: room.seats[info.seat].name,
      text: res.tranca ? "¡Trancado!" : "¡Paso!",
    });
    this._emitRoomState(room);
    this._scheduleBotIfNeeded(room);
    return { ok: true };
  }

  nextRound(socket, payload = {}) {
    const { info, room } = this._resolveActor(socket, payload);
    if (!info || !room) return { ok: false, reason: "No estás en una sala." };
    if (info.isSpectator || info.seat < 0) return { ok: false, reason: "Solo los jugadores pueden iniciar la siguiente mano." };
    if (!room.engine) return { ok: false, reason: "Partida no iniciada." };
    if (!room.engine.roundOver) return { ok: false, reason: "La mano sigue en curso." };

    if (room.engine.matchOver) {
      room.engine = new VenezuelanDominoEngine({
        players: room.seats.map((s) => ({ name: s.name, isBot: s.isBot })),
        targetScore: room.targetScore,
      });
    } else {
      room.engine.startNewRound();
    }

    this._emitRoomState(room);
    this._scheduleBotIfNeeded(room);
    return { ok: true };
  }

  sendQuickChat(socket, text) {
    const info = this.socketToRoom.get(socket.id);
    if (!info) return;
    const room = this.rooms.get(info.code);
    if (!room) return;
    const cleanText = String(text || "").trim().slice(0, 60);
    if (!cleanText) return;

    const senderName = info.isSpectator
      ? `${room.spectators.get(socket.id)?.name || "Espectador"} (👁)`
      : room.seats[info.seat]?.name || "Jugador";

    this.io.to(room.code).emit("room:chat", {
      seat: info.seat,
      name: senderName,
      text: cleanText,
    });
  }

  leaveCurrentRoom(socket, { explicit = false } = {}) {
    const info = this.socketToRoom.get(socket.id);
    if (!info) return;
    this.socketToRoom.delete(socket.id);
    socket.leave(info.code);

    const room = this.rooms.get(info.code);
    if (!room) return;

    if (info.isSpectator) {
      room.spectators.delete(socket.id);
      this._emitRoomState(room);
      this.broadcastLobbyList();
      return;
    }

    const seatObj = room.seats[info.seat];
    if (seatObj && seatObj.socketId === socket.id) {
      if (room.status === "lobby" || explicit) {
        if (room.status === "lobby") {
          room.seats[info.seat] = null;
        } else {
          // Si salió explícitamente en medio de una partida, un bot toma su lugar para no trancar la mesa
          seatObj.isBot = true;
          seatObj.connected = true;
          seatObj.socketId = null;
          seatObj.name = `${seatObj.name} (Bot)`;
          if (room.engine) {
            room.engine.players[info.seat].isBot = true;
            room.engine.players[info.seat].name = seatObj.name;
          }
          this._scheduleBotIfNeeded(room);
        }
      } else {
        // Desconexión temporal (ej. recarga de página en celular): conservar asiento para reconexión
        seatObj.connected = false;
        seatObj.socketId = null;
      }
    }

    // Reasignar anfitrión si salió del lobby
    if (room.status === "lobby" && room.hostToken === info.playerToken) {
      const nextHuman = room.seats.find((s) => s && !s.isBot && s.connected);
      if (nextHuman) {
        room.hostToken = nextHuman.playerToken;
        room.hostName = nextHuman.name;
      }
    }

    const anyConnectedHuman = room.seats.some((s) => s && !s.isBot && s.connected);
    if (!anyConnectedHuman) {
      if (room.botTimer) clearTimeout(room.botTimer);
      // En lobby se elimina al instante; en partida se da 2 min de gracia para reconexión
      if (room.status === "lobby") {
        this.rooms.delete(room.code);
      } else {
        room.cleanupTimer = setTimeout(() => {
          const stillEmpty = !room.seats.some((s) => s && !s.isBot && s.connected);
          if (stillEmpty) {
            if (room.botTimer) clearTimeout(room.botTimer);
            this.rooms.delete(room.code);
            this.broadcastLobbyList();
          }
        }, 120_000);
      }
    } else {
      this._emitRoomState(room);
    }

    this.broadcastLobbyList();
  }

  _scheduleBotIfNeeded(room) {
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
    if (!room.engine || room.engine.roundOver || room.engine.matchOver) return;

    const turnSeat = room.engine.currentTurn;
    const seatObj = room.seats[turnSeat];
    if (!seatObj?.isBot) return;

    room.botTimer = setTimeout(() => {
      if (!this.rooms.has(room.code) || !room.engine || room.engine.roundOver) return;
      if (room.engine.currentTurn !== turnSeat) return;

      const move = room.engine.chooseBotMove(turnSeat);
      if (move) {
        room.engine.playTile(turnSeat, move.tile.id, move.side);
        this.io.to(room.code).emit("game:sfx", { type: "clack" });
      } else if (room.engine.canDrawFromBoneyard(turnSeat)) {
        room.engine.drawFromBoneyard(turnSeat);
        this.io.to(room.code).emit("game:sfx", { type: "draw" });
      } else {
        const res = room.engine.passTurn(turnSeat);
        this.io.to(room.code).emit("game:sfx", { type: "knock" });
        this.io.to(room.code).emit("room:chat", {
          seat: turnSeat,
          name: seatObj.name,
          text: res.tranca ? "¡Trancado!" : "¡Paso!",
        });
      }

      this._emitRoomState(room);
      this._scheduleBotIfNeeded(room);
    }, 850);
  }

  _emitRoomState(room) {
    const baseRoom = {
      code: room.code,
      hostName: room.hostName,
      maxPlayers: room.maxPlayers,
      targetScore: room.targetScore,
      status: room.status,
      spectatorCount: room.spectators.size,
      seats: room.seats.map((s, idx) =>
        s
          ? {
              seat: idx,
              name: s.name,
              isBot: s.isBot,
              connected: s.connected,
              team: room.maxPlayers === 4 ? idx % 2 : idx,
              isHost: s.playerToken === room.hostToken,
            }
          : null
      ),
    };

    for (const s of room.seats) {
      if (!s || s.isBot || !s.socketId) continue;
      const sock = this.io.sockets.sockets.get(s.socketId);
      if (!sock) continue;

      sock.emit("room:state", {
        ...baseRoom,
        mySeat: s.seat,
        isSpectator: false,
        isHost: s.playerToken === room.hostToken,
        game: room.engine ? room.engine.getStateForSeat(s.seat) : null,
      });
    }

    // Enviar estado sanitizado (sin manos ocultas) a todos los espectadores
    if (room.spectators.size > 0) {
      const spectatorGame = room.engine ? room.engine.getStateForSeat(-1) : null;
      for (const spec of room.spectators.values()) {
        const sock = this.io.sockets.sockets.get(spec.socketId);
        if (!sock) continue;
        sock.emit("room:state", {
          ...baseRoom,
          mySeat: -1,
          isSpectator: true,
          isHost: false,
          game: spectatorGame,
        });
      }
    }
  }
}
