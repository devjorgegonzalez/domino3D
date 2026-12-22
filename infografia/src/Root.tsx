import React from "react";
import { Composition } from "remotion";
import { DominoInfografia } from "./DominoInfografia";
import {
  VIDEO_DURATION_FRAMES,
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
} from "./design-system";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="DominoVenezolanoInfografia"
      component={DominoInfografia}
      durationInFrames={VIDEO_DURATION_FRAMES}
      fps={VIDEO_FPS}
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
    />
  );
};
