import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { DS, VIDEO_DURATION_FRAMES } from "./design-system";
import { Scene1Hero } from "./scenes/Scene1Hero";
import { Scene2Rules } from "./scenes/Scene2Rules";
import { Scene3LobbyQR } from "./scenes/Scene3LobbyQR";
import { Scene4Gameplay3D } from "./scenes/Scene4Gameplay3D";
import { Scene5Architecture } from "./scenes/Scene5Architecture";
import { Scene6Outro } from "./scenes/Scene6Outro";

export const DominoInfografia: React.FC = () => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [0, VIDEO_DURATION_FRAMES - 1], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: DS.colors.bgDark }}>
      <Sequence from={0} durationInFrames={135}>
        <Scene1Hero />
      </Sequence>
      <Sequence from={135} durationInFrames={150}>
        <Scene2Rules />
      </Sequence>
      <Sequence from={285} durationInFrames={165}>
        <Scene3LobbyQR />
      </Sequence>
      <Sequence from={450} durationInFrames={180}>
        <Scene4Gameplay3D />
      </Sequence>
      <Sequence from={630} durationInFrames={150}>
        <Scene5Architecture />
      </Sequence>
      <Sequence from={780} durationInFrames={120}>
        <Scene6Outro />
      </Sequence>

      {/* Barra dorada discreta de progreso inferior */}
      <div
        style={{
          position: "absolute",
          left: 44,
          right: 44,
          bottom: 12,
          height: 5,
          borderRadius: 99,
          background: "rgba(255,255,255,0.08)",
          overflow: "hidden",
          zIndex: 50,
        }}
      >
        <div
          style={{
            width: `${progress}%`,
            height: "100%",
            background: `linear-gradient(90deg, ${DS.colors.emeraldBright}, ${DS.colors.goldBright})`,
            boxShadow: `0 0 12px ${DS.colors.goldBright}`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
