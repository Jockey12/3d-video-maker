import React from "react";
import { Composition } from "remotion";
import { WaitWhyOverlay, type WaitWhyOverlayProps } from "./WaitWhyOverlay";

const defaultProps: WaitWhyOverlayProps = {
  videoSrc: "",
  topic: "EXPLAINER",
  totalDurationSec: 40,
  words: [],
  hudBadges: [],
  zoneOverlays: [],
  layoutArchetype: "hero_with_deck",
  beats: []
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="WaitWhyShort"
      component={WaitWhyOverlay}
      width={1080}
      height={1920}
      fps={60}
      durationInFrames={2400}
      defaultProps={defaultProps}
      calculateMetadata={({ props }) => {
        const dur = Math.max(1, Number(props.totalDurationSec) || 40);
        return {
          durationInFrames: Math.ceil(dur * 60),
          fps: 60,
          width: 1080,
          height: 1920
        };
      }}
    />
  );
};
