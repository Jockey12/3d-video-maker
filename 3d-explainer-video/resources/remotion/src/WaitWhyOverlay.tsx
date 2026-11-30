import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, OffthreadVideo, useCurrentFrame, useVideoConfig } from "remotion";
// @ts-ignore Single-source JS renderer shared with Playwright Stage 3 compositor
import { STAGE3_CSS, mountStage3, updateStage3AtFrame } from "../../stage3_renderer.mjs";

export interface WordTiming {
  word: string;
  start_sec: number;
  end_sec: number;
  beat_id?: number;
  highlight?: boolean;
}

export interface HudBadge {
  id: string;
  text: string;
  start_sec: number;
  end_sec: number;
  x?: number;
  y?: number;
  tone?: "cyan" | "slate" | "red" | "mint" | string;
}

export interface ZoneOverlay {
  id?: string;
  zone: string;
  type: string;
  variant?: "floating" | "compact" | "glass" | string;
  chrome?: "floating" | "compact" | "glass" | string;
  start_sec: number;
  end_sec: number;
  highlight_sec?: number;
  beat_id?: number;
  layout_archetype?: string;
  tone?: string;
  content?: string;
  props?: Record<string, unknown>;
}

export interface BeatSummary {
  id?: number;
  label?: string;
  start_sec: number;
  end_sec: number;
  layout_archetype?: string;
  caption_slot?: string;
}

export interface WaitWhyOverlayProps {
  videoSrc: string;
  topic?: string;
  totalDurationSec: number;
  words: WordTiming[];
  hudBadges: HudBadge[];
  zoneOverlays?: ZoneOverlay[];
  layoutArchetype?: string;
  beats?: BeatSummary[];
}

export const WaitWhyOverlay: React.FC<WaitWhyOverlayProps> = ({
  videoSrc,
  totalDurationSec,
  words,
  hudBadges,
  zoneOverlays = [],
  layoutArchetype = "hero_with_deck",
  beats = []
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<ReturnType<typeof mountStage3> | null>(null);

  useLayoutEffect(() => {
    if (!hostRef.current) return;
    handleRef.current = mountStage3(hostRef.current, {
      totalDurationSec,
      fps,
      words,
      hudBadges,
      zoneOverlays,
      layoutArchetype,
      beats
    });
    updateStage3AtFrame(handleRef.current, frame);
  }, [totalDurationSec, fps, words, hudBadges, zoneOverlays, layoutArchetype, beats]);

  useLayoutEffect(() => {
    if (handleRef.current) {
      updateStage3AtFrame(handleRef.current, frame);
    }
  }, [frame]);

  return (
    <AbsoluteFill style={{ backgroundColor: "transparent" }}>
      <style>{STAGE3_CSS}</style>
      {videoSrc ? <OffthreadVideo src={videoSrc} style={{ width: 1080, height: 1920 }} /> : null}
      <div ref={hostRef} style={{ position: "absolute", inset: 0, width: 1080, height: 1920 }} />
    </AbsoluteFill>
  );
};
