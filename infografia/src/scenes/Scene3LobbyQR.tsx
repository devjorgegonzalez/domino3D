import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { DS } from "../design-system";
import { GlassCard, ScreenshotFrame, SectionHeader, StageBackground } from "../components/Primitives";

export const Scene3LobbyQR: React.FC = () => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [148, 164], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const highlights = [
    {
      title: "Código QR Offline en LAN",
      desc: "Generado localmente en SVG: apunta la cámara del teléfono y entra con el código pre-cargado.",
      color: DS.colors.goldBright,
    },
    {
      title: "Salas con Código de 4 Letras",
      desc: "Lista automática de mesas activas en tu Wi-Fi para entrar con un solo toque.",
      color: DS.colors.greenOk,
    },
    {
      title: "Modo Espectador en Vivo (👁 Ver)",
      desc: "Observa cualquier mesa en curso sin ver manos ocultas y con marcador Pareja A vs B.",
      color: DS.colors.players.cyan,
    },
    {
      title: "Reconexión Automática + Bots",
      desc: "Si recargas tu celular vuelves a tu asiento exacto; rellena puestos libres con bots al instante.",
      color: DS.colors.players.orange,
    },
  ];

  return (
    <AbsoluteFill style={{ fontFamily: DS.fonts.sans, opacity: fadeIn * fadeOut }}>
      <StageBackground accent={DS.colors.players.cyan} />

      <div
        style={{
          position: "relative",
          zIndex: 2,
          padding: "56px 80px",
          height: "100%",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <SectionHeader
          eyebrow="Capturas Reales · Lobby LAN e Invitación QR"
          title="Conecta a Toda la Casa en Segundos"
          subtitle="Sin cuentas, sin internet externo y compatible con celulares, tablets y PCs en el mismo Wi-Fi."
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 0.72fr",
            gap: 28,
            alignItems: "center",
            marginTop: 6,
          }}
        >
          <ScreenshotFrame
            src="screenshots/01-lobby-lan.png"
            label="Lobby Red Local · http://192.168.0.160:3000"
            badgeColor={DS.colors.greenOk}
            delay={8}
            width={990}
            height={520}
          />

          <ScreenshotFrame
            src="screenshots/02-qr-invitacion.png"
            label="Invitación QR Instantánea · Mesa AR5C"
            badgeColor={DS.colors.goldBright}
            delay={22}
            width={710}
            height={520}
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 18,
            marginTop: 24,
          }}
        >
          {highlights.map((h, i) => (
            <GlassCard
              key={i}
              accentColor={h.color}
              delay={32 + i * 8}
              style={{ padding: "16px 20px" }}
            >
              <div style={{ fontSize: 20, fontWeight: 800, color: h.color, marginBottom: 6 }}>
                {h.title}
              </div>
              <div style={{ fontSize: 16, color: DS.colors.muted, lineHeight: 1.35 }}>
                {h.desc}
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
