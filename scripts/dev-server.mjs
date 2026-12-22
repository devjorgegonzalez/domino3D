#!/usr/bin/env node
/**
 * Servidor estático local sin dependencias externas para el prototipo 3D.
 * Escucha en 0.0.0.0 para permitir pruebas también desde otros dispositivos en tu red local.
 */

import * as http from "node:http";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  // Redirigir raíz directo al prototipo 3D
  if (urlPath === "/" || urlPath === "/prototype") {
    res.writeHead(302, { Location: "/prototype/" });
    res.end();
    return;
  }

  const relativePath = decodeURIComponent(urlPath === "/prototype/" ? "/prototype/index.html" : urlPath);
  const safePath = path.normalize(relativePath).replace(/^(\.\.[/\\])+/, "");
  let filePath = path.join(ROOT_DIR, safePath);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  }

  if (!filePath.startsWith(ROOT_DIR) || !fs.existsSync(filePath)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("404 - Archivo no encontrado: " + relativePath);
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";

  res.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": "no-cache",
  });
  fs.createReadStream(filePath).pipe(res);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Error: El puerto ${PORT} ya está en uso. Prueba con: $env:PORT=3005; npm run prototype`);
  } else {
    console.error("Error al iniciar el servidor:", err);
  }
  process.exit(1);
});

server.listen(PORT, "0.0.0.0", () => {
  const lanIp = getLanIp();
  console.log("\n==================================================");
  console.log("  Dominó Venezolano 3D — Prototipo Local Activo");
  console.log("==================================================");
  console.log(`  Local:  http://localhost:${PORT}/prototype/`);
  if (lanIp) {
    console.log(`  Red:    http://${lanIp}:${PORT}/prototype/`);
  }
  console.log("  Presiona Ctrl+C para detener.\n");
});
