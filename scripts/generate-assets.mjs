#!/usr/bin/env node
/**
 * Generador de Assets Visuales y Texturas PBR para Dominó Venezolano 3D
 * Usa el SDK oficial de Google AI Studio / Gemini API (@google/genai >= 3.5.0)
 * con la API de Interactions y los modelos Nano Banana.
 *
 * Uso:
 *   export GEMINI_API_KEY="tu_api_key_de_ai_studio"   # PowerShell: $env:GEMINI_API_KEY="..."
 *   npm install
 *   node scripts/generate-assets.mjs --dry-run        # Ver costos estimados sin gastar
 *   node scripts/generate-assets.mjs                  # Generar todos los assets en /assets
 *   node scripts/generate-assets.mjs --model gemini-3.1-flash-lite-image --size 1K
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.resolve(__dirname, "..", "assets");

// Tarifas oficiales Gemini Developer API (Paid Tier Standard, USD por imagen)
// Fuente: https://aistudio.google.com/docs/pricing
const PRICING_PER_IMAGE_USD = {
  "gemini-nano-banana-2.1": { "1K": 0.0336, "2K": 0.0504, "4K": 0.113 },
  "gemini-3.1-flash-lite-image": { "1K": 0.0336, "2K": 0.0504, "4K": 0.113 },
  "gemini-3-pro-image": { "1K": 0.134, "2K": 0.134, "4K": 0.24 },
};

const ASSETS = [
  {
    filename: "concept-table-3d.jpg",
    aspectRatio: "16:9",
    purpose: "Concept art del prototipo 3D y dirección de arte",
    prompt:
      "High-resolution 16:9 3D video game concept art mockup of a Venezuelan Domino web game. Angled 3/4 player perspective of a traditional mahogany wood domino table with brass corners and deep emerald green baize felt. Realistic ivory 3D domino tiles with crisp black pips and brass spinners arranged in a classic winding chain with double-six placed perpendicularly. Warm tropical Caracas terrace evening lighting, clean modern HUD overlay showing NOSOTROS and ELLOS score counters.",
  },
  {
    filename: "texture-felt-table.jpg",
    aspectRatio: "1:1",
    purpose: "Textura PBR repetible para el tapete verde de la mesa 3D",
    prompt:
      "Perfectly seamless, flat top-down orthographic 1:1 PBR diffuse texture of classic dark emerald green casino/domino club baize wool felt fabric. Uniform studio lighting, zero perspective distortion, no shadows, no borders, fine woven felt fibers ready for Three.js tiling.",
  },
  {
    filename: "texture-mahogany-wood.jpg",
    aspectRatio: "1:1",
    purpose: "Textura PBR repetible de madera caoba venezolana para el marco de la mesa",
    prompt:
      "Perfectly seamless, flat top-down orthographic 1:1 PBR diffuse texture of polished Venezuelan mahogany hardwood (caoba) with rich reddish-brown wood grain and satin finish. Uniform even studio lighting, zero perspective distortion, no vignette, tileable edges for Three.js.",
  },
  {
    filename: "texture-domino-back.jpg",
    aspectRatio: "9:16",
    purpose: "Reverso decorativo para las fichas de dominó 3D",
    prompt:
      "Clean flat top-down vertical orthographic texture for the ornate back face of a classic luxury Venezuelan domino tile. Warm polished ivory resin background, thin burgundy and antique gold filigree border, symmetrical minimalist golden sunburst emblem in the center. Uniform lighting, no 3D angle, no shadows.",
  },
];

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    model: "gemini-nano-banana-2.1",
    size: "1K",
    only: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--model" && argv[i + 1]) opts.model = argv[++i];
    else if (arg === "--size" && argv[i + 1]) opts.size = argv[++i].toUpperCase();
    else if (arg === "--only" && argv[i + 1]) opts.only = argv[++i];
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const selected = opts.only
    ? ASSETS.filter((a) => a.filename.includes(opts.only))
    : ASSETS;

  const unitPrice =
    PRICING_PER_IMAGE_USD[opts.model]?.[opts.size] ??
    PRICING_PER_IMAGE_USD["gemini-nano-banana-2.1"]["1K"];
  const totalCost = unitPrice * selected.length;

  console.log("=== Dominó Venezolano 3D — Generador AI Studio ===");
  console.log(`Modelo:      ${opts.model}`);
  console.log(`Resolución:  ${opts.size}`);
  console.log(`Assets:      ${selected.length}`);
  console.log(`Costo est.:  $${totalCost.toFixed(4)} USD (Standard) | $${(totalCost / 2).toFixed(4)} USD (Batch)\n`);

  for (const asset of selected) {
    console.log(`  • ${asset.filename} (${asset.aspectRatio}) — ${asset.purpose}`);
  }

  if (opts.dryRun) {
    console.log("\n[dry-run] No se realizaron llamadas a la API.");
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    console.error(
      "\nError: Falta GEMINI_API_KEY. Obtén tu clave en https://aistudio.google.com/apikey y configúrala antes de ejecutar."
    );
    process.exit(1);
  }

  const { GoogleGenAI } = await import("@google/genai");
  const ai = new GoogleGenAI({});
  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  for (const asset of selected) {
    const outPath = path.join(ASSETS_DIR, asset.filename);
    console.log(`\nGenerando ${asset.filename} con ${opts.model} (${opts.size})...`);

    const interaction = await ai.interactions.create({
      model: opts.model,
      input: asset.prompt,
      response_format: {
        type: "image",
        mime_type: "image/jpeg",
        aspect_ratio: asset.aspectRatio,
        image_size: opts.size,
      },
    });

    if (!interaction.output_image?.data) {
      console.error(`  ✗ No se recibió imagen para ${asset.filename}`);
      continue;
    }

    fs.writeFileSync(outPath, Buffer.from(interaction.output_image.data, "base64"));
    console.log(`  ✓ Guardado en ${outPath}`);
  }

  console.log("\n¡Listo! Todos los assets fueron generados.");
}

main().catch((err) => {
  console.error("Error inesperado:", err);
  process.exit(1);
});
