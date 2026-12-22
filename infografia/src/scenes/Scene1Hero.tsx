import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DS } from "../design-system";
import { DominoVector, StageBackground } from "../components/Primitives";

export const Scene1Hero: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleProg = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 14, stiffness: 100 } });
  const subProg = spring({ frame: Math.max(0, frame - 22), fps, config: { damping: 15, stiffness: 110 } });
  const pillsProg = spring({ frame: Math.max(0, frame - 36), fps, config: { damping: 16, stiffness: 110 } });

  const tiles = [
    { a: 6, b: 6, color: DS.colors.players.magenta, rot: -14, x: -240, y: 20, delay: 4 },
    { a: 5, b: 6, color: DS.colors.players.cyan, rot: -5, x: -80, y: -18, delay: 10 },
    { a: 4, b: 4, color: DS.colors.players.orange, rot: 5, x: 80, y: -12, delay: 16 },
    { a: 3, b: 5, color: DS.colors.players.yellow, rot: 14, x: 240, y: 24, delay: 22 },
  ];

  const fadeOut = interpolate(frame, [115, 134], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ fontFamily: DS.fonts.sans, opacity: fadeOut }}>
      <StageBackground accent={DS.colors.goldBright} />

      <div
        style={{
          position: "relative",
          zIndex: 2,
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "70px 100px",
          textAlign: "center",
        }}
      >
        {/* Abanico animado de fichas 3D con los 4 colores de jugador */}
        <div
          style={{
            position: "relative",
            width: 680,
            height: 230,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 34,
          }}
        >
          {tiles.map((t, idx) => {
            const p = spring({
              frame: Math.max(0, frame - t.delay),
              fps,
              config: { damping: 13, stiffness: 110 },
            });
            const ty = interpolate(p, [0, 1], [110, t.y]);
            const floatY = Math.sin(frame * 0.06 + idx * 1.4) * 6;
            return (
              <div
                key={idx}
                style={{
                  position: "absolute",
                  opacity: p,
                  transform: `translate(${t.x}px, ${ty + floatY}px) rotate(${t.rot}deg)`,
                }}
              >
                <DominoVector a={t.a} b={t.b} scale={1.08} borderColor={t.color} />
              </div>
            );
          })}
        </div>

        {/* Badge superior */}
        <div
          style={{
            opacity: titleProg,
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "8px 22px",
            borderRadius: DS.radii.pill,
            background: "rgba(19, 83, 59, 0.55)",
            border: `1.5px solid ${DS.colors.borderGold}`,
            color: DS.colors.goldBright,
            fontSize: 20,
            fontWeight: 800,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            marginBottom: 20,
          }}
        >
          INFOGRAFÍA DEL PROYECTO · WEB 3D MULTIJUGADOR
        </div>

        {/* Título Principal */}
        <div
          style={{
            opacity: titleProg,
            transform: `translateY(${interpolate(titleProg, [0, 1], [28, 0])}px)`,
            fontSize: 94,
            fontWeight: 900,
            letterSpacing: "0.06em",
            lineHeight: 1.02,
            background: `linear-gradient(180deg, #fff5cc 0%, ${DS.colors.goldBright} 48%, ${DS.colors.gold} 100%)`,
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            textShadow: "0 14px 40px rgba(0,0,0,0.45)",
          }}
        >
          DOMINÓ VENEZOLANO 3D
        </div>

        {/* Subtítulo */}
        <div
          style={{
            opacity: subProg,
            transform: `translateY(${interpolate(subProg, [0, 1], [20, 0])}px)`,
            marginTop: 22,
            fontSize: 32,
            color: DS.colors.text,
            maxWidth: 1180,
            lineHeight: 1.35,
          }}
        >
          Partidas de <strong style={{ color: DS.colors.goldBright }}>2 a 4 jugadores</strong> en tu
          red local, mesa de caoba en <strong style={{ color: DS.colors.players.cyan }}>Three.js</strong>{" "}
          y despliegue en un comando con{" "}
          <strong style={{ color: DS.colors.greenOk }}>Docker</strong>.
        </div>

        {/* Chips de pilares */}
        <div
          style={{
            opacity: pillsProg,
            transform: `translateY(${interpolate(pillsProg, [0, 1], [20, 0])}px)`,
            display: "flex",
            gap: 18,
            marginTop: 40,
          }}
        >
          {[
            { label: "Reglas Venezolanas", color: DS.colors.goldBright },
            { label: "100% Offline en LAN", color: DS.colors.greenOk },
            { label: "Invitación por QR", color: DS.colors.players.cyan },
            { label: "Texturas AI Studio", color: DS.colors.players.magenta },
          ].map((pill, i) => (
            <div
              key={i}
              style={{
                padding: "12px 24px",
                borderRadius: DS.radii.pill,
                background: DS.colors.panelGlass,
                border: `1.5px solid ${pill.color}88`,
                color: DS.colors.text,
                fontSize: 22,
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: 10,
                boxShadow: DS.shadows.card,
              }}
            >
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: "50%",
                  background: pill.color,
                  boxShadow: `0 0 10px ${pill.color}`,
                }}
              />
              {pill.label}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
