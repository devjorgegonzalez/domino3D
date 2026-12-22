import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { DS } from "../design-system";
import { GlassCard, ScreenshotFrame, SectionHeader, StageBackground } from "../components/Primitives";

export const Scene4Gameplay3D: React.FC = () => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [162, 179], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const features = [
    {
      label: "Bordes 3D + Log por Color",
      detail: "Cada jugador recibe un color único al iniciar la partida, visible en sus fichas puestas y en el log.",
      color: DS.colors.players.magenta,
    },
    {
      label: "Extremos Azul / Naranja",
      detail: "Los botones Izquierda (azul) y Derecha (naranja) coinciden con los círculos 3D sobre la mesa.",
      color: DS.colors.players.cyan,
    },
    {
      label: "Vista Jugador y Vista Mesa",
      detail: "Cámara orbital 3D + vista cenital completa que abarca los 4 bordes y se adapta a móviles.",
      color: DS.colors.goldBright,
    },
    {
      label: "Botón Ocultar Fichas 🙈",
      detail: "Voltea tus fichas boca abajo con un toque para jugar en la sala sin que nadie espíe tu mano.",
      color: DS.colors.players.orange,
    },
  ];

  return (
    <AbsoluteFill style={{ fontFamily: DS.fonts.sans, opacity: fadeIn * fadeOut }}>
      <StageBackground accent={DS.colors.gold} />

      <div
        style={{
          position: "relative",
          zIndex: 2,
          padding: "54px 80px",
          height: "100%",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <SectionHeader
          eyebrow="Experiencia 3D en Vivo · Three.js + Texturas PBR"
          title="Mesa de Caoba, Paño Esmeralda e Identidad Visual"
          subtitle="Geometría 3D procedural de fichas con remache de bronce y texturas generadas con Google AI Studio."
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 28,
            alignItems: "center",
            marginTop: 4,
          }}
        >
          <ScreenshotFrame
            src="screenshots/03-juego-3d-jugador.png"
            label="Vista Jugador 3/4 · Bordes de Color y Log"
            badgeColor={DS.colors.players.orange}
            delay={8}
            width={860}
            height={525}
          />

          <ScreenshotFrame
            src="screenshots/04-juego-3d-vista-mesa.png"
            label="Vista Mesa Completa · Encuadre Cenital Total"
            badgeColor={DS.colors.players.cyan}
            delay={22}
            width={860}
            height={525}
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 18,
            marginTop: 22,
          }}
        >
          {features.map((f, i) => (
            <GlassCard
              key={i}
              accentColor={f.color}
              delay={34 + i * 8}
              style={{ padding: "16px 20px" }}
            >
              <div style={{ fontSize: 19, fontWeight: 800, color: f.color, marginBottom: 6 }}>
                {f.label}
              </div>
              <div style={{ fontSize: 16, color: DS.colors.muted, lineHeight: 1.35 }}>
                {f.detail}
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
