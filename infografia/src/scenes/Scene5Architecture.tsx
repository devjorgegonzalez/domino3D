import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { DS } from "../design-system";
import { GlassCard, SectionHeader, StageBackground } from "../components/Primitives";

export const Scene5Architecture: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fadeIn = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [134, 149], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const pulse = 0.65 + Math.sin(frame * 0.14) * 0.35;

  const stats = [
    { value: "< 80 MB", label: "Consumo de RAM", sub: "Un solo contenedor Alpine", color: DS.colors.greenOk },
    { value: "100%", label: "Offline en Red Local", sub: "Three.js, Socket.IO y QR locales", color: DS.colors.players.cyan },
    { value: "~$0.13", label: "Costo Assets IA", sub: "4 imágenes en Nano Banana 2.1", color: DS.colors.goldBright },
    { value: "$0 / mes", label: "Operación en Casa", sub: "Opciones gratis en nube / Tunnel", color: DS.colors.players.magenta },
  ];

  const clients = [
    { name: "Jugador 1 · PC", color: DS.colors.players.orange },
    { name: "Jugador 2 · Teléfono", color: DS.colors.players.cyan },
    { name: "Jugador 3 · Laptop", color: DS.colors.players.magenta },
    { name: "Jugador 4 / Espectador", color: DS.colors.players.yellow },
  ];

  return (
    <AbsoluteFill style={{ fontFamily: DS.fonts.sans, opacity: fadeIn * fadeOut }}>
      <StageBackground accent={DS.colors.greenOk} />

      <div
        style={{
          position: "relative",
          zIndex: 2,
          padding: "58px 86px",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <SectionHeader
          eyebrow="Arquitectura Ligera · Docker + Tiempo Real"
          title="Diseñado para Rendimiento y Costo Mínimo"
          subtitle="Todo el stack vive empaquetado en un contenedor Docker sin base de datos ni dependencias externas."
        />

        {/* Diagrama animado de arquitectura */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "0.95fr 0.25fr 1.3fr",
            alignItems: "center",
            gap: 18,
            margin: "10px 0 26px",
          }}
        >
          {/* Columna Clientes */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {clients.map((c, idx) => (
              <GlassCard
                key={idx}
                accentColor={c.color}
                delay={8 + idx * 7}
                style={{
                  padding: "16px 22px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ fontSize: 22, fontWeight: 800, color: DS.colors.text }}>{c.name}</div>
                <span
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    color: c.color,
                    fontFamily: DS.fonts.mono,
                  }}
                >
                  WebGL 3D
                </span>
              </GlassCard>
            ))}
          </div>

          {/* Conectores WebSocket */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 12,
              opacity: spring({ frame: Math.max(0, frame - 24), fps }),
            }}
          >
            <div
              style={{
                width: "100%",
                height: 5,
                borderRadius: 99,
                background: `linear-gradient(90deg, ${DS.colors.players.cyan}, ${DS.colors.goldBright})`,
                boxShadow: `0 0 18px rgba(56,189,248,${pulse})`,
              }}
            />
            <div
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: DS.colors.goldBright,
                fontFamily: DS.fonts.mono,
                textAlign: "center",
              }}
            >
              Socket.IO
              <br />
              WS LAN
            </div>
            <div
              style={{
                width: "100%",
                height: 5,
                borderRadius: 99,
                background: `linear-gradient(90deg, ${DS.colors.goldBright}, ${DS.colors.greenOk})`,
                boxShadow: `0 0 18px rgba(74,222,128,${pulse})`,
              }}
            />
          </div>

          {/* Contenedor Docker */}
          <GlassCard
            accentColor={DS.colors.goldBright}
            delay={20}
            style={{
              padding: "28px 32px",
              background: "rgba(12, 26, 20, 0.94)",
              border: `2px dashed ${DS.colors.gold}`,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 18,
              }}
            >
              <div style={{ fontSize: 28, fontWeight: 900, color: DS.colors.goldBright }}>
                CONTENEDOR DOCKER · PUERTO 3000
              </div>
              <span
                style={{
                  fontFamily: DS.fonts.mono,
                  fontSize: 16,
                  padding: "6px 12px",
                  borderRadius: 8,
                  background: "rgba(74, 222, 128, 0.16)",
                  color: DS.colors.greenOk,
                }}
              >
                node:20-alpine
              </span>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              {[
                { t: "Express + Socket.IO", d: "Salas, reconexión, espectadores y chat rápido" },
                { t: "Motor Autoritativo", d: "Reglas venezolanas verificadas y bots IA" },
                { t: "Three.js + PBR Local", d: "Servido desde /vendor/three y /assets sin CDN" },
                { t: "API QR SVG Offline", d: "Invitaciones escaneables sin servicios externos" },
              ].map((b, i) => (
                <div
                  key={i}
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: `1px solid ${DS.colors.borderSoft}`,
                    borderRadius: 14,
                    padding: "14px 16px",
                  }}
                >
                  <div style={{ fontSize: 20, fontWeight: 800, color: DS.colors.text, marginBottom: 4 }}>
                    {b.t}
                  </div>
                  <div style={{ fontSize: 16, color: DS.colors.muted, lineHeight: 1.35 }}>
                    {b.d}
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>

        {/* KPIs inferiores */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 22 }}>
          {stats.map((s, idx) => (
            <GlassCard
              key={idx}
              accentColor={s.color}
              delay={38 + idx * 8}
              style={{ textAlign: "center", padding: "22px 20px" }}
            >
              <div style={{ fontSize: 46, fontWeight: 900, color: s.color, lineHeight: 1.05 }}>
                {s.value}
              </div>
              <div style={{ fontSize: 21, fontWeight: 800, color: DS.colors.text, marginTop: 8 }}>
                {s.label}
              </div>
              <div style={{ fontSize: 16, color: DS.colors.muted, marginTop: 4 }}>{s.sub}</div>
            </GlassCard>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
