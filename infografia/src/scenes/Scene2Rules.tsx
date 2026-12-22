import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { DS } from "../design-system";
import { DominoVector, GlassCard, SectionHeader, StageBackground } from "../components/Primitives";

export const Scene2Rules: React.FC = () => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [132, 149], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const rules = [
    {
      badge: "MANO #1 · SALIDA",
      title: "La Cochina (6|6) abre la partida",
      desc: "En la primera mano sale obligatoriamente quien tenga el doble seis (o la ficha más alta en juego en modos con pote).",
      color: DS.colors.goldBright,
      tile: { a: 6, b: 6 },
    },
    {
      badge: "ROTACIÓN OFICIAL",
      title: "Sentido antihorario en cada mano",
      desc: "Los turnos giran hacia la derecha. En cada nueva mano sale siempre el jugador siguiente al que comenzó la mano anterior.",
      color: DS.colors.players.cyan,
      tile: { a: 5, b: 6 },
    },
    {
      badge: "2, 3 O 4 JUGADORES",
      title: "Parejas A vs B o juego con Pote",
      desc: "Con 4 jugadores se reparten las 28 fichas (7 c/u) en parejas. Con 2 o 3 jugadores las fichas sobrantes van al pote.",
      color: DS.colors.players.orange,
      tile: { a: 4, b: 4 },
    },
    {
      badge: "DOMINÓ, TRANCA Y ¡ZAPATERO!",
      title: "Conteo automático a 100 puntos",
      desc: "Gana quien pega primero o quien queda con menos pintas en tranca. Meta configurable (50, 100, 150 o 200 pts) y bots opcionales.",
      color: DS.colors.players.magenta,
      tile: { a: 0, b: 0 },
    },
  ];

  return (
    <AbsoluteFill style={{ fontFamily: DS.fonts.sans, opacity: fadeIn * fadeOut }}>
      <StageBackground accent={DS.colors.emeraldBright} />

      <div
        style={{
          position: "relative",
          zIndex: 2,
          padding: "64px 86px",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <SectionHeader
          eyebrow="Motor Autoritativo · Reglas Venezolanas"
          title="Fiel al Dominó Tradicional de Club"
          subtitle="Validación 100% en el servidor: cada jugador recibe solo sus propias fichas hasta revelarlas al final de la mano."
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 28,
            flex: 1,
            alignContent: "center",
          }}
        >
          {rules.map((r, idx) => (
            <GlassCard
              key={idx}
              accentColor={r.color}
              delay={10 + idx * 12}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 28,
                padding: "28px 32px",
              }}
            >
              <div style={{ flexShrink: 0 }}>
                <DominoVector a={r.tile.a} b={r.tile.b} scale={0.78} borderColor={r.color} />
              </div>
              <div>
                <div
                  style={{
                    fontSize: 15,
                    fontWeight: 800,
                    letterSpacing: "0.14em",
                    color: r.color,
                    marginBottom: 8,
                  }}
                >
                  {r.badge}
                </div>
                <div
                  style={{
                    fontSize: 30,
                    fontWeight: 800,
                    color: DS.colors.text,
                    marginBottom: 10,
                    lineHeight: 1.18,
                  }}
                >
                  {r.title}
                </div>
                <div
                  style={{
                    fontSize: 21,
                    color: DS.colors.muted,
                    lineHeight: 1.4,
                  }}
                >
                  {r.desc}
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
