import React from "react";
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { DS } from "../design-system";

const PIP_MAP: Record<number, number[]> = {
  0: [],
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export const StageBackground: React.FC<{ accent?: string }> = ({ accent = DS.colors.gold }) => {
  const frame = useCurrentFrame();
  const drift = Math.sin(frame * 0.025) * 30;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: `radial-gradient(circle at ${50 + drift * 0.12}% 32%, ${DS.colors.bgRadial} 0%, ${DS.colors.bgMid} 48%, ${DS.colors.bgDark} 100%)`,
        overflow: "hidden",
      }}
    >
      {/* Sutil cuadrícula de paño esmeralda */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(212,175,55,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(212,175,55,0.04) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
      />
      {/* Halo de luz ambiental */}
      <div
        style={{
          position: "absolute",
          top: -180,
          left: "50%",
          width: 1100,
          height: 520,
          transform: `translateX(${-550 + drift}px)`,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${accent}22 0%, transparent 70%)`,
          filter: "blur(30px)",
        }}
      />
      {/* Marco fino dorado perimetral */}
      <div
        style={{
          position: "absolute",
          inset: 26,
          borderRadius: 28,
          border: `1.5px solid ${DS.colors.borderGold}`,
          pointerEvents: "none",
        }}
      />
    </div>
  );
};

export const DominoVector: React.FC<{
  a: number;
  b: number;
  scale?: number;
  horizontal?: boolean;
  borderColor?: string;
  style?: React.CSSProperties;
}> = ({ a, b, scale = 1, horizontal = false, borderColor, style }) => {
  const w = 96 * scale;
  const h = 188 * scale;

  const renderHalf = (val: number) => (
    <div
      style={{
        width: "100%",
        height: 76 * scale,
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        gridTemplateRows: "repeat(3, 1fr)",
        placeItems: "center",
      }}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <div
          key={idx}
          style={{
            width: 13 * scale,
            height: 13 * scale,
            borderRadius: "50%",
            background: PIP_MAP[val]?.includes(idx) ? "#16161a" : "transparent",
            boxShadow: PIP_MAP[val]?.includes(idx)
              ? "inset 0 2px 2px rgba(255,255,255,0.22)"
              : "none",
          }}
        />
      ))}
    </div>
  );

  return (
    <div
      style={{
        width: w,
        height: h,
        borderRadius: 15 * scale,
        background: `linear-gradient(155deg, #fffdf7 0%, ${DS.colors.ivory} 55%, ${DS.colors.ivoryShade} 100%)`,
        border: `${4 * scale}px solid ${borderColor ? borderColor : "#c9bea5"}`,
        boxShadow: borderColor
          ? `0 ${14 * scale}px ${28 * scale}px rgba(0,0,0,0.55), 0 0 ${18 * scale}px ${borderColor}66`
          : `0 ${14 * scale}px ${28 * scale}px rgba(0,0,0,0.55)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding: `${10 * scale}px ${8 * scale}px`,
        transform: horizontal ? "rotate(90deg)" : undefined,
        position: "relative",
        ...style,
      }}
    >
      {renderHalf(a)}
      <div
        style={{
          width: "82%",
          height: 3 * scale,
          background: "#3c352d",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 14 * scale,
            height: 14 * scale,
            transform: "translate(-50%, -50%)",
            borderRadius: "50%",
            background: "radial-gradient(circle at 35% 35%, #ffe699, #b8860b)",
            border: `${1.5 * scale}px solid #6b4e09`,
          }}
        />
      </div>
      {renderHalf(b)}
    </div>
  );
};

export const SectionHeader: React.FC<{
  eyebrow: string;
  title: string;
  subtitle?: string;
}> = ({ eyebrow, title, subtitle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const prog = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });
  const y = interpolate(prog, [0, 1], [-24, 0]);

  return (
    <div
      style={{
        opacity: prog,
        transform: `translateY(${y}px)`,
        marginBottom: 28,
      }}
    >
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          padding: "7px 18px",
          borderRadius: DS.radii.pill,
          background: "rgba(19, 83, 59, 0.45)",
          border: `1px solid ${DS.colors.borderGold}`,
          color: DS.colors.goldBright,
          fontSize: 18,
          fontWeight: 700,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          marginBottom: 14,
        }}
      >
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: "50%",
            background: DS.colors.greenOk,
            boxShadow: `0 0 10px ${DS.colors.greenOk}`,
          }}
        />
        {eyebrow}
      </div>
      <div
        style={{
          fontSize: 54,
          fontWeight: 900,
          color: DS.colors.text,
          letterSpacing: "0.02em",
          lineHeight: 1.08,
        }}
      >
        {title}
      </div>
      {subtitle && (
        <div
          style={{
            marginTop: 10,
            fontSize: 24,
            color: DS.colors.muted,
            lineHeight: 1.35,
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
};

export const GlassCard: React.FC<{
  children: React.ReactNode;
  accentColor?: string;
  delay?: number;
  style?: React.CSSProperties;
}> = ({ children, accentColor, delay = 0, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const prog = spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 15, stiffness: 115 } });
  const y = interpolate(prog, [0, 1], [32, 0]);

  return (
    <div
      style={{
        opacity: prog,
        transform: `translateY(${y}px)`,
        background: DS.colors.panelGlass,
        border: `1.5px solid ${accentColor ? `${accentColor}77` : DS.colors.borderGold}`,
        borderLeft: accentColor ? `6px solid ${accentColor}` : undefined,
        borderRadius: DS.radii.card,
        padding: "24px 28px",
        boxShadow: DS.shadows.card,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const ScreenshotFrame: React.FC<{
  src: string;
  label: string;
  badgeColor?: string;
  delay?: number;
  width?: number;
  height?: number;
}> = ({ src, label, badgeColor = DS.colors.goldBright, delay = 0, width = 820, height = 515 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const prog = spring({ frame: Math.max(0, frame - delay), fps, config: { damping: 16, stiffness: 100 } });
  const scale = interpolate(prog, [0, 1], [0.92, 1]);
  const zoom = interpolate(frame, [delay, delay + 160], [1.0, 1.045], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        opacity: prog,
        transform: `scale(${scale})`,
        width,
        background: DS.colors.panelSolid,
        borderRadius: DS.radii.frame,
        border: `2px solid ${DS.colors.borderGold}`,
        boxShadow: `${DS.shadows.card}, ${DS.shadows.goldGlow}`,
        overflow: "hidden",
      }}
    >
      {/* Barra superior estilo ventana */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "11px 18px",
          background: "rgba(9, 15, 13, 0.95)",
          borderBottom: `1px solid ${DS.colors.borderSoft}`,
        }}
      >
        <div style={{ display: "flex", gap: 8 }}>
          <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#f87171" }} />
          <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#facc15" }} />
          <span style={{ width: 11, height: 11, borderRadius: "50%", background: "#4ade80" }} />
        </div>
        <div
          style={{
            fontSize: 16,
            fontWeight: 700,
            color: badgeColor,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
          }}
        >
          {label}
        </div>
        <div style={{ width: 45 }} />
      </div>
      <div style={{ width, height, overflow: "hidden", position: "relative" }}>
        <Img
          src={staticFile(src)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${zoom})`,
          }}
        />
      </div>
    </div>
  );
};
