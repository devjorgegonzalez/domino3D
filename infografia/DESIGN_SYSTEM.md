# Sistema de Diseño — Dominó Venezolano 3D (Infografía Remotion)

Extraído directamente de las 4 capturas en vivo de la aplicación (`public/screenshots/01-lobby-lan.png` a `04-juego-3d-vista-mesa.png`) para garantizar coherencia total entre el producto real y el video infográfico.

## 1. Paleta Cromática

| Rol | Token | Valor Hex / RGBA | Inspiración en la App |
| :--- | :--- | :--- | :--- |
| Fondo principal | `bgDark` | `#080d0b` | Ambiente nocturno de club caraqueño |
| Luz radial de escena | `bgRadial` | `#1d2b24` | Iluminación cálida sobre la mesa |
| Superficie Glass | `panelGlass` | `rgba(13, 22, 18, 0.90)` | Tarjetas HUD, Lobby y Modal QR |
| Borde Dorado | `borderGold` | `rgba(212, 175, 55, 0.42)` | Marcos de tarjetas y botones |
| Oro Principal | `gold` | `#e5c158` | Títulos, acentos y remaches de bronce |
| Oro Brillante | `goldBright` | `#ffd970` | CTA, códigos de sala y marcadores |
| Paño Esmeralda | `emerald` | `#13533b` | Tapete de la mesa 3D |
| Caoba Venezolana | `mahogany` | `#6e3219` | Marco de madera de la mesa 3D |
| Marfil Ficha | `ivory` | `#f8f4e8` | Cuerpo de las fichas de dominó |
| Jugador 1 (Azul) | `playerCyan` | `#38bdf8` | Borde 3D, log y extremo Izquierdo |
| Jugador 2 (Naranja) | `playerOrange` | `#fb923c` | Borde 3D, log y extremo Derecho |
| Jugador 3 (Magenta) | `playerMagenta` | `#e879f9` | Borde 3D y log |
| Jugador 4 (Amarillo) | `playerYellow` | `#facc15` | Borde 3D y log |
| Estado Activo / LAN | `greenOk` | `#4ade80` | Indicador de turno y enlace LAN |

## 2. Tipografía
- **Display / UI:** `Inter, "Segoe UI", system-ui, -apple-system, sans-serif` (títulos en `800–900`, uppercase con `letter-spacing: 0.08em`).
- **Código / IP / Comandos:** `"JetBrains Mono", "Fira Code", Consolas, monospace` (códigos de mesa `AR5C`, `docker compose up -d --build`, URLs LAN).

## 3. Componentes Reutilizables
- **GlassCard:** Panel translúcido con borde dorado `1.5px`, `borderRadius: 22px` y sombra profunda.
- **DominoVector:** Ficha vectorial con pintas `0..6`, línea central, remache de bronce y borde del color del jugador.
- **ScreenshotFrame:** Marco con cabecera estilo navegador/app, borde dorado sutil y animación suave de entrada + paneo para mostrar las capturas reales.
- **ColorBadge / StatPill:** Insignias compactas inspiradas en los chips de chat rápido y el indicador de red local.
