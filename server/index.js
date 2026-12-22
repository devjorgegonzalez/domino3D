#!/usr/bin/env node
import http from "node:http";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import express from "express";
import QRCode from "qrcode";
import { Server } from "socket.io";
import { RoomManager } from "./room-manager.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT) || 3000;

function getLanIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === "IPv4" && !net.internal) {
        // Priorizar redes domésticas 192.168.x.x / 10.x.x.x y evitar IPs internas de bridge Docker (172.17-31.x.x)
        if (!/^172\.(1[6-9]|2\d|3[0-1])\./.test(net.address)) {
          ips.push(net.address);
        }
      }
    }
  }
  return ips;
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
});

const rooms = new RoomManager(io);

// Archivos estáticos del cliente, texturas PBR y Three.js local (100% offline en LAN)
app.use(express.static(path.join(ROOT_DIR, "public")));
app.use("/assets", express.static(path.join(ROOT_DIR, "assets")));
app.use("/vendor/three", express.static(path.join(ROOT_DIR, "node_modules", "three")));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", activeRooms: rooms.rooms.size });
});

app.get("/api/network-info", (_req, res) => {
  res.json({
    port: PORT,
    lanIps: getLanIps(),
    hostHint: process.env.LAN_HOST || null,
  });
});

app.get("/api/qr", async (req, res) => {
  const text = String(req.query.text || "").trim();
  if (!text || text.length > 512) {
    res.status(400).json({ error: "Texto inválido para generar QR." });
    return;
  }
  try {
    const svg = await QRCode.toString(text, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 2,
      width: 280,
      color: { dark: "#111815", light: "#ffffff" },
    });
    res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.send(svg);
  } catch (err) {
    console.error("Error generando QR:", err);
    res.status(500).json({ error: "No se pudo generar el código QR." });
  }
});

io.on("connection", (socket) => {
  // Enviar lista inicial de mesas en LAN
  socket.emit("lobby:rooms", rooms.getPublicRoomsList());

  socket.on("lobby:refresh", () => {
    socket.emit("lobby:rooms", rooms.getPublicRoomsList());
  });

  socket.on("room:create", (payload, ack) => {
    const res = rooms.createRoom(socket, payload || {});
    if (typeof ack === "function") ack(res);
  });

  socket.on("room:join", (payload, ack) => {
    const res = rooms.joinRoom(socket, payload || {});
    if (typeof ack === "function") ack(res);
  });

  socket.on("room:spectate", (payload, ack) => {
    const res = rooms.spectateRoom(socket, payload || {});
    if (typeof ack === "function") ack(res);
  });

  socket.on("room:change-seat", (seat, ack) => {
    const res = rooms.changeSeat(socket, seat);
    if (typeof ack === "function") ack(res);
  });

  socket.on("room:start", (payload, ack) => {
    const res = rooms.startMatch(socket, payload || {});
    if (typeof ack === "function") ack(res);
  });

  socket.on("room:leave", (ack) => {
    rooms.leaveCurrentRoom(socket, { explicit: true });
    if (typeof ack === "function") ack({ ok: true });
  });

  socket.on("room:sync", (payload, ack) => {
    const res = rooms.syncRoom(socket, payload || {});
    if (typeof ack === "function") ack(res);
  });

  socket.on("game:play", (payload, ack) => {
    const res = rooms.playTile(socket, payload || {});
    if (typeof ack === "function") ack(res);
  });

  socket.on("game:draw", (payload, ack) => {
    const cb = typeof payload === "function" ? payload : ack;
    const data = typeof payload === "function" ? {} : payload || {};
    const res = rooms.drawFromBoneyard(socket, data);
    if (typeof cb === "function") cb(res);
  });

  socket.on("game:pass", (payload, ack) => {
    const cb = typeof payload === "function" ? payload : ack;
    const data = typeof payload === "function" ? {} : payload || {};
    const res = rooms.passTurn(socket, data);
    if (typeof cb === "function") cb(res);
  });

  socket.on("game:next-round", (payload, ack) => {
    const cb = typeof payload === "function" ? payload : ack;
    const data = typeof payload === "function" ? {} : payload || {};
    const res = rooms.nextRound(socket, data);
    if (typeof cb === "function") cb(res);
  });

  socket.on("room:chat", (text) => {
    rooms.sendQuickChat(socket, text);
  });

  socket.on("disconnect", () => {
    rooms.leaveCurrentRoom(socket, { explicit: false });
  });
});

server.listen(PORT, "0.0.0.0", () => {
  const ips = getLanIps();
  console.log("\n========================================================");
  console.log("  DOMINÓ VENEZOLANO 3D — Servidor Multijugador LAN");
  console.log("========================================================");
  console.log(`  Local:  http://localhost:${PORT}`);
  for (const ip of ips) {
    console.log(`  LAN:    http://${ip}:${PORT}`);
  }
  console.log("  Listo para partidas de 2 a 4 jugadores en red local.\n");
});
