# Dominó Venezolano 3D — Multijugador en Red Local (Docker)

Juego web 3D de **Dominó Venezolano** para **2 a 4 jugadores en línea en tu red local**, construido con **Three.js + Socket.IO + Node.js** y empaquetado en **Docker** (100% funcional sin internet una vez construido).

## Características
- **2 a 4 jugadores en red local:**
  - **4 Jugadores (Parejas A vs B):** 28 fichas repartidas (7 c/u), sin pote.
  - **3 Jugadores:** 7 fichas c/u + 7 en el pote.
  - **2 Jugadores (1 vs 1):** 7 fichas c/u + 14 en el pote.
  - Opción de **rellenar puestos vacíos con Bots** si faltan personas en casa.
- **Reglas básicas del Dominó Venezolano:**
  - Salida obligatoria con la **cochina (`6|6`)** en la primera mano.
  - Turnos en **sentido antihorario** (cada jugador siempre se ve sentado al sur de la mesa 3D).
  - Detección automática de **Dominó** y **Tranca** (gana el menor puntaje en mano) con revelación de fichas al final de la mano.
  - Meta configurable (50, 100 clásica, 150 o 200 puntos) y aviso de **¡Zapatero!**.
- **Servidor autoritativo y reconexión:** Cada jugador recibe solo sus propias fichas; si alguien recarga su celular en medio de la partida, vuelve automáticamente a su asiento.
- **Three.js y texturas PBR servidos localmente:** Carga instantánea en LAN sin depender de CDNs externos.

## Despliegue rápido con Docker (Recomendado)

```powershell
# Opcional: pasa la IP de tu PC en tu Wi-Fi para el botón de invitación
$env:LAN_HOST="192.168.0.160"
docker compose up -d --build
```

Luego abre en tu navegador:
- **En esta PC:** `http://localhost:3000`
- **Desde teléfonos / laptops en tu Wi-Fi:** `http://<IP-DE-TU-PC>:3000` (ej. `http://192.168.0.160:3000`)

Para detener el contenedor:
```powershell
docker compose down
```

## Ejecución local sin Docker

```powershell
npm install --omit=optional
npm start
```

## Regenerar texturas con Google AI Studio (Opcional)

```powershell
$env:GEMINI_API_KEY="tu_clave_de_ai_studio"
npm run generate-assets:dry-run   # Ver costo estimado antes de generar
npm run generate-assets           # Generar assets en /assets
```
