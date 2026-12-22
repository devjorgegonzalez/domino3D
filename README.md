# Dominó Venezolano 3D — Multijugador en Red Local (Docker)

Juego web **3D multijugador en tiempo real** de **Dominó Venezolano** para **2 a 4 jugadores** (y espectadores ilimitados) pensado para jugar en familia o con amigos dentro de tu red local Wi-Fi, sin depender de internet ni servicios externos.

Construido con **Three.js**, **Node.js**, **Express**, **Socket.IO**, texturas PBR generadas con **Google AI Studio**, empaquetado en **Docker**, e incluye un proyecto en **Remotion** que exporta la infografía animada del proyecto a video MP4 Full HD.

---

## Video Infografía del Proyecto

> **Video Full HD (1920×1080 · 30 fps · 30 s · H.264)** generado con [Remotion](infografia/) a partir del sistema de diseño y las capturas reales de la aplicación.

- **Ver / Descargar video MP4:** [`infografia/out/domino-venezolano-infografia.mp4`](infografia/out/domino-venezolano-infografia.mp4)

<video src="infografia/out/domino-venezolano-infografia.mp4" controls preload="metadata" width="100%" poster="assets/concept-table-3d.jpg">
  Tu navegador o visor Markdown no soporta video embebido. Abre directamente <a href="infografia/out/domino-venezolano-infografia.mp4">domino-venezolano-infografia.mp4</a>.
</video>

---

## Capturas Reales de la Aplicación

| Lobby LAN (Red Local + Espectadores) | Invitación por Código QR Offline |
| :---: | :---: |
| ![Lobby LAN](infografia/public/screenshots/01-lobby-lan.png) | ![Modal QR](infografia/public/screenshots/02-qr-invitacion.png) |

| Mesa 3D — Vista Jugador (Bordes de Color y Log) | Mesa 3D — Vista Mesa Completa (Cenital) |
| :---: | :---: |
| ![Vista Jugador 3D](infografia/public/screenshots/03-juego-3d-jugador.png) | ![Vista Mesa Cenital](infografia/public/screenshots/04-juego-3d-vista-mesa.png) |

<details>
<summary>Ver Concept Art inicial generado con IA (Google AI Studio / Nano Banana)</summary>

![Concept Art 3D](assets/concept-table-3d.jpg)

</details>

---

## Cómo Funciona el Juego

### Reglas del Dominó Venezolano Implementadas
- **Modos de 2, 3 y 4 jugadores:**
  - **4 Jugadores (Parejas A vs B):** Se reparten las 28 fichas completas (`7` por jugador), sin pote. Asientos `1 y 3` forman la Pareja A y `2 y 4` la Pareja B.
  - **3 Jugadores (Individual):** `7` fichas cada uno y `7` fichas en el **pote** para agarrar cuando no tienes jugada.
  - **2 Jugadores (1 vs 1):** `7` fichas cada uno y `14` fichas en el **pote**.
  - **Bots opcionales:** Si faltan personas en casa, el anfitrión puede activar *"Rellenar puestos vacíos con Bots"* antes de repartir.
- **Salida y rotación oficial:**
  - En la **Mano #1** sale obligatoriamente quien tenga **la cochina (`6|6`)** (o el doble / ficha más alta en juego en modos con pote).
  - En cada mano siguiente (**Mano #2, #3...**), la salida **rota siempre al jugador siguiente al que comenzó la mano anterior** en sentido antihorario (hacia la derecha), sin importar quién ganó la mano previa.
- **Turnos en sentido antihorario:** Cada jugador se ve siempre sentado en el borde inferior (Sur) de la mesa 3D; el siguiente turno siempre está a su derecha (Este).
- **Dominó, Tranca y ¡Zapatero!:**
  - **Dominó:** Quien queda sin fichas primero gana la mano y suma las pintas restantes de los rivales.
  - **Tranca:** Cuando todos pasan consecutivamente (con pote vacío), gana quien tenga menos pintas en mano y suma las pintas del rival (empate exacto = mano nula sin puntos).
  - **Meta configurable:** `50`, `100` (clásica), `150` o `200` puntos, con revelación automática de todas las fichas al cerrar cada mano y aviso especial de **¡Zapatero!** al ganar dejando al rival en 0.

### Experiencia 3D y Funciones de Red Local
- **Colores únicos por jugador:** Al iniciar cada partida se asigna un color distinto a cada jugador (`Azul`, `Naranja`, `Magenta`, `Amarillo`). Ese color tiñe los **bordes de cada ficha 3D** que coloca en la mesa, su texto en el **log de jugadas** y su indicador alrededor de la mesa.
- **Extremos Izquierda / Derecha sin confusión:** Cuando una ficha encaja en ambos extremos, los botones **Izquierda (azul)** y **Derecha (naranja)** muestran el número exacto de cada punta y coinciden con los **círculos pulsantes 3D** del mismo color sobre la mesa. Al abrir con un doble (`6|6`, `4|4`, etc.), la segunda jugada se coloca directo con 1 clic.
- **Invitación por QR 100% offline:** Desde la sala de espera, el botón **`📱 Ver QR`** genera un SVG local con la URL LAN y el código de sala pre-cargado (`http://<IP>:3000/?room=CODIGO`).
- **Modo Espectador (`👁 Ver`):** Cualquier persona en la red puede ver una partida en vivo (sin acceso a las manos ocultas de los jugadores) con vista completa de los 4 bordes y marcador en tiempo real.
- **Botón Ocultar Fichas (`🙈`):** Voltea tu mano boca abajo con un toque para jugar en la sala sin que nadie mire tus fichas.
- **Cámaras 3D y soporte móvil:** Cámara orbital libre, presets **Vista Jugador** y **Vista Mesa** (encuadre cenital completo que se adapta automáticamente a pantallas verticales de teléfono), chat rápido venezolano (`¡Cochina!`, `¡Paso!`, `¡Trancado!`, `¡Buena jugada!`, `¡Me pegué!`), sonido sintético de golpe de ficha sobre madera y reconexión automática si recargas el navegador.

---

## Arquitectura y Desarrollo

El proyecto se construyó de forma iterativa en cuatro etapas:

1. **Fase 1 — Prototipo 3D y Dirección de Arte con IA (`prototype/`, `scripts/generate-assets.mjs`):**
   - Se generaron 1 *concept art* y 3 texturas PBR repetibles (paño verde esmeralda, madera caoba venezolana y reverso ornamental de ficha) usando los modelos de generación de imágenes de **Google AI Studio (`gemini-nano-banana-2.1`)**, con un costo aproximado de **~\$0.13 USD** por el paquete base de 4 imágenes en 1K.
   - En lugar de generar 28 mallas 3D costosas, las fichas se construyen **proceduralmente en Three.js (\$0 USD)** con caras Canvas 2D de alta resolución y remache metálico de bronce central.
2. **Fase 2 — Multijugador Autoritativo y Docker (`server/`, `public/`, `Dockerfile`):**
   - El servidor **Node.js + Express + Socket.IO** mantiene el estado autoritativo de cada sala y envía a cada cliente únicamente su propia mano (imposible ver fichas ajenas desde DevTools).
   - **Three.js**, **Socket.IO**, las texturas PBR y la librería **QRCode** se sirven directamente desde el contenedor Docker (`node:20-alpine`, `< 80 MB RAM`), logrando carga instantánea y operación **100% offline en LAN**.
3. **Fase 3 — Pulido de Jugabilidad y Móvil:**
   - Auto-recuperación de asiento por `playerToken` ante microcortes Wi-Fi, encuadre 3D adaptativo para teléfonos verticales, botones y círculos 3D azul/naranja, modo espectador, ocultar fichas, colores por jugador y rotación estricta del salidor.
4. **Fase 4 — Sistema de Diseño e Infografía en Remotion (`infografia/`):**
   - A partir de las capturas reales de la app en ejecución se documentó el sistema de diseño (`infografia/DESIGN_SYSTEM.md`) y se creó un proyecto Remotion desde cero con 6 escenas animadas y render reproducible en Docker (`infografia/Dockerfile`).

```mermaid
flowchart LR
    P1["Jugador 1 (PC)"] <-->|WebSocket Socket.IO| SRV
    P2["Jugador 2 (Teléfono LAN)"] <-->|WebSocket Socket.IO| SRV
    P3["Jugador 3 (Laptop LAN)"] <-->|WebSocket Socket.IO| SRV
    P4["Jugador 4 / Espectador 👁"] <-->|WebSocket Socket.IO| SRV

    subgraph DOCKER["Contenedor Docker (node:20-alpine · Puerto 3000)"]
        SRV["Express + Socket.IO<br/>server/room-manager.js<br/>Salas, Reconexión, QR SVG Offline"]
        ENG["Motor Autoritativo<br/>server/domino-engine.js<br/>Reglas Venezolanas + Bots IA"]
        STATIC["Estáticos Locales (100% Offline)<br/>Three.js (/vendor/three) + public/ + assets/"]
        SRV <--> ENG
        SRV --- STATIC
    end
```

---

## Estructura del Proyecto

```text
domino3D/
├── assets/                   # Concept art y texturas PBR (paño, caoba, reverso)
├── server/
│   ├── index.js              # Servidor Express + Socket.IO + API /api/qr y /api/network-info
│   ├── room-manager.js       # Gestión de salas LAN, asientos, bots, espectadores y reconexión
│   ├── domino-engine.js      # Motor autoritativo de reglas del Dominó Venezolano
│   └── test-engine.mjs       # Pruebas unitarias y de regresión (2P, 3P, 4P, doble 4, colores, rotación)
├── public/
│   ├── index.html            # Lobby LAN, Sala de Espera, Modal QR y HUD de partida
│   ├── styles.css            # Diseño club venezolano + responsive para móviles
│   ├── scene3d.js            # Mesa 3D Three.js, cámara adaptativa, fichas con bordes de color
│   └── client.js             # Cliente Socket.IO, estado local, sonido Web Audio y controles
├── infografia/               # Proyecto Remotion (diseño, 6 escenas, capturas, Dockerfile y MP4)
│   ├── DESIGN_SYSTEM.md      # Tokens de color, tipografía y componentes extraídos de la app
│   ├── public/screenshots/   # 4 capturas reales en vivo (1280×800)
│   ├── src/                  # Composición y escenas animadas en React + Remotion
│   └── out/                  # Video exportado domino-venezolano-infografia.mp4
├── prototype/                # Prototipo inicial offline de Fase 1 (1 humano vs bots)
├── scripts/
│   ├── generate-assets.mjs   # Generador de texturas con Google AI Studio (@google/genai)
│   └── dev-server.mjs        # Servidor estático ligero para el prototipo
├── Dockerfile                # Imagen de producción del juego (< 80 MB RAM)
├── docker-compose.yml        # Orquestación en 1 comando para red local
└── package.json
```

---

## Despliegue Rápido en Red Local (Docker)

### 1. Levantar el juego
```powershell
# Opcional: indica la IP de tu PC en tu Wi-Fi para el código QR y el botón "Copiar"
$env:LAN_HOST="192.168.0.160"
docker compose up -d --build
```

### 2. Abrir y jugar
- **En la misma PC:** `http://localhost:3000`
- **Desde teléfonos, tablets o laptops en tu Wi-Fi:** `http://<IP-DE-TU-PC>:3000` (o escaneando el **código QR** desde la sala de espera).

> **Tip de red en Windows:** Si otros dispositivos en el mismo Wi-Fi no pueden abrir la página, permite el puerto TCP `3000` de entrada en el Firewall de Windows para redes privadas.

### 3. Comandos útiles
```powershell
# Ver logs del servidor en vivo
docker compose logs -f

# Detener el contenedor
docker compose down
```

---

## Desarrollo Local, Pruebas y Extras

### Ejecutar pruebas del motor de reglas
```powershell
node server/test-engine.mjs
```

### Ejecutar el servidor sin Docker
```powershell
npm install --omit=optional
npm start
```

### Regenerar texturas PBR con Google AI Studio (opcional)
```powershell
$env:GEMINI_API_KEY="tu_clave_de_ai_studio"
npm run generate-assets:dry-run   # Ver costo estimado sin gastar
npm run generate-assets           # Generar nuevas texturas en /assets
```

### Re-renderizar la infografía MP4 con Remotion en Docker
```powershell
docker build -t domino-infografia-remotion .\infografia
docker run --rm --shm-size=2g -v "${PWD}\infografia\out:/app/out" domino-infografia-remotion
```
