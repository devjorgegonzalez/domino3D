import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DS } from "../design-system";
import { DominoVector, StageBackground } from "../components/Primitives";

export const Scene6Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  const cardProg = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 14, stiffness: 105 } });

  const fullCmd = "docker compose up -d --build";
  const chars = Math.min(fullCmd.length, Math.floor(Math.max(0, frame - 18) * 1.1));
  const typedCmd = fullCmd.slice(0, chars);
  const cursorVisible = Math.floor(frame / 10) % 2 === 0;

  return (
    <AbsoluteFill style={{ fontFamily: DS.fonts.sans, opacity: fadeIn }}>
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
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 36,
            marginBottom: 34,
            opacity: cardProg,
            transform: `scale(${interpolate(cardProg, [0, 1], [0.85, 1])})`,
          }}
        >
          <DominoVector a={6} b={6} scale={0.92} borderColor={DS.colors.players.cyan} />
          <div style={{ textAlign: "left" }}>
            <div
              style={{
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: "0.18em",
                color: DS.colors.greenOk,
                textTransform: "uppercase",
                marginBottom: 8,
              }}
            >
              LISTO PARA JUGAR EN TU RED LOCAL
            </div>
            <div
              style={{
                fontSize: 72,
                fontWeight: 900,
                color: DS.colors.goldBright,
                letterSpacing: "0.04em",
                lineHeight: 1.05,
              }}
            >
              DOMINÓ VENEZOLANO 3D
            </div>
            <div style={{ fontSize: 28, color: DS.colors.muted, marginTop: 10 }}>
              2 a 4 Jugadores · Modo Espectador · QR Offline · Docker
            </div>
          </div>
          <DominoVector a={4} b={4} scale={0.92} borderColor={DS.colors.players.orange} />
        </div>

        {/* Terminal de despliegue */}
        <div
          style={{
            opacity: cardProg,
            transform: `translateY(${interpolate(cardProg, [0, 1], [32, 0])}px)`,
            width: 980,
            background: "#070c0a",
            border: `2px solid ${DS.colors.borderGold}`,
            borderRadius: 22,
            padding: "28px 36px",
            boxShadow: `${DS.shadows.card}, ${DS.shadows.goldGlow}`,
            textAlign: "left",
          }}
        >
          <div style={{ display: "flex", gap: 9, marginBottom: 18 }}>
            <span style={{ width: 13, height: 13, borderRadius: "50%", background: "#f87171" }} />
            <span style={{ width: 13, height: 13, borderRadius: "50%", background: "#facc15" }} />
            <span style={{ width: 13, height: 13, borderRadius: "50%", background: "#4ade80" }} />
            <span
              style={{
                marginLeft: 12,
                fontSize: 16,
                color: DS.colors.muted,
                fontFamily: DS.fonts.mono,
              }}
            >
              Despliegue en 1 comando
            </span>
          </div>

          <div
            style={{
              fontFamily: DS.fonts.mono,
              fontSize: 38,
              fontWeight: 700,
              color: DS.colors.greenOk,
            }}
          >
            <span style={{ color: DS.colors.gold }}>$ </span>
            {typedCmd}
            <span style={{ opacity: cursorVisible ? 1 : 0, color: DS.colors.goldBright }}>▌</span>
          </div>

          <div
            style={{
              marginTop: 18,
              fontFamily: DS.fonts.mono,
              fontSize: 22,
              color: DS.colors.muted,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <span>Local: http://localhost:3000</span>
            <span style={{ color: DS.colors.players.cyan }}>Wi-Fi LAN: http://192.168.0.160:3000</span>
          </div>
        </div>

        <div
          style={{
            marginTop: 34,
            fontSize: 28,
            fontWeight: 700,
            color: DS.colors.text,
            opacity: interpolate(frame, [40, 62], [0, 1], { extrapolateRight: "clamp" }),
          }}
        >
          ¡Saca la cochina, tranca la mesa y disfruta en familia!
        </div>
      </div>
    </AbsoluteFill>
  );
};
