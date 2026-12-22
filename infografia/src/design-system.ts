export const DS = {
  colors: {
    bgDark: "#080d0b",
    bgMid: "#0e1714",
    bgRadial: "#1c2d25",
    panelGlass: "rgba(13, 22, 18, 0.90)",
    panelSolid: "#111c17",
    borderGold: "rgba(212, 175, 55, 0.42)",
    borderSoft: "rgba(255, 255, 255, 0.10)",
    gold: "#e5c158",
    goldBright: "#ffd970",
    goldDark: "#9d7118",
    emerald: "#13533b",
    emeraldBright: "#1d7a55",
    mahogany: "#7a3b20",
    ivory: "#f8f4e8",
    ivoryShade: "#e8dec4",
    text: "#f3f1ea",
    muted: "#b5c1bb",
    greenOk: "#4ade80",
    players: {
      cyan: "#38bdf8",
      orange: "#fb923c",
      magenta: "#e879f9",
      yellow: "#facc15",
    },
  },
  fonts: {
    sans: '"Liberation Sans", "DejaVu Sans", "Segoe UI", system-ui, sans-serif',
    mono: '"DejaVu Sans Mono", "Liberation Mono", Consolas, monospace',
  },
  radii: {
    card: 24,
    pill: 999,
    frame: 20,
  },
  shadows: {
    card: "0 24px 60px rgba(0, 0, 0, 0.62)",
    goldGlow: "0 0 36px rgba(229, 193, 88, 0.25)",
  },
} as const;

export const VIDEO_FPS = 30;
export const VIDEO_WIDTH = 1920;
export const VIDEO_HEIGHT = 1080;
export const VIDEO_DURATION_FRAMES = 900; // 30 segundos exactos a 30 fps
