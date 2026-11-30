import React, { useMemo } from "react";
import {
  AbsoluteFill,
  OffthreadVideo,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig
} from "remotion";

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

export interface BeatSummary {
  id?: number;
  label?: string;
  start_sec: number;
  end_sec: number;
}

export interface WaitWhyOverlayProps {
  videoSrc: string;
  topic?: string;
  totalDurationSec: number;
  words: WordTiming[];
  hudBadges: HudBadge[];
  beats?: BeatSummary[];
}

interface PhraseChunk {
  words: WordTiming[];
  startSec: number;
  endSec: number;
}

function groupWordsIntoPhrases(words: WordTiming[], maxWordsPerPhrase = 6): PhraseChunk[] {
  const chunks: PhraseChunk[] = [];
  let buf: WordTiming[] = [];
  const flush = () => {
    if (buf.length === 0) return;
    chunks.push({
      words: buf,
      startSec: buf[0].start_sec,
      endSec: buf[buf.length - 1].end_sec
    });
    buf = [];
  };

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const prev = buf[buf.length - 1];
    if (prev && prev.beat_id !== w.beat_id) flush();
    buf.push(w);
    const endsSentence = /[.!?\u2014]$/.test(w.word);
    if (buf.length >= maxWordsPerPhrase || endsSentence) {
      flush();
    }
  }
  flush();
  return chunks;
}

export const WaitWhyOverlay: React.FC<WaitWhyOverlayProps> = ({
  videoSrc,
  topic = "EXPLAINER",
  totalDurationSec,
  words,
  hudBadges,
  beats = []
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;

  const phrases = useMemo(() => groupWordsIntoPhrases(words, 6), [words]);
  const activePhrase = useMemo(() => {
    for (let i = 0; i < phrases.length; i++) {
      const p = phrases[i];
      const nextStart = i + 1 < phrases.length ? phrases[i + 1].startSec : totalDurationSec + 0.5;
      const tailHold = Math.min(p.endSec + 0.22, nextStart);
      if (t >= p.startSec - 0.04 && t < tailHold) return p;
    }
    return null;
  }, [phrases, t, totalDurationSec]);

  const activeBeat = useMemo(
    () => beats.find((b) => t >= b.start_sec && t < b.end_sec) ?? beats[beats.length - 1],
    [beats, t]
  );

  const progressPct = Math.max(0, Math.min(100, (frame / Math.max(1, durationInFrames - 1)) * 100));
  const phraseStartFrame = activePhrase ? Math.round(activePhrase.startSec * fps) : 0;
  const phraseSpring = spring({
    frame: Math.max(0, frame - phraseStartFrame),
    fps,
    config: { damping: 200 }
  });
  void topic;

  return (
    <AbsoluteFill style={{ backgroundColor: "transparent", fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif' }}>
      {videoSrc ? <OffthreadVideo src={videoSrc} style={{ width: 1080, height: 1920 }} /> : null}

      {/* 3px Top Progress Bar */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 1080,
          height: 3,
          backgroundColor: "rgba(148, 163, 184, 0.2)"
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: 3,
            backgroundColor: "#38BDF8",
            boxShadow: "0 0 10px rgba(56, 189, 248, 0.7)"
          }}
        />
      </div>

      {/* Technical HUD Callout Badges */}
      {hudBadges.map((badge) => {
        if (t < badge.start_sec || t >= badge.end_sec) return null;
        const enterFrame = Math.round(badge.start_sec * fps);
        const exitFrame = Math.round(badge.end_sec * fps);
        const enterSpr = spring({
          frame: Math.max(0, frame - enterFrame),
          fps,
          config: { damping: 200 }
        });
        const fadeOut = interpolate(frame, [Math.max(enterFrame, exitFrame - 8), exitFrame], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp"
        });
        const accent =
          badge.tone === "red"
            ? "#FF4D5A"
            : badge.tone === "mint"
              ? "#34D399"
              : badge.tone === "cyan"
                ? "#38BDF8"
                : "rgba(148, 163, 184, 0.45)";

        return (
          <div
            key={badge.id}
            style={{
              position: "absolute",
              left: badge.x ?? 540,
              top: badge.y ?? 154,
              transform: `translate(-50%, -50%) translateY(${(1 - enterSpr) * 10}px) scale(${0.95 + 0.05 * enterSpr})`,
              opacity: enterSpr * fadeOut,
              padding: "8px 22px",
              borderRadius: 999,
              backgroundColor: "rgba(10, 15, 28, 0.86)",
              border: `1.5px solid ${accent}`,
              color: badge.tone === "cyan" ? "#7DD3FC" : "#F8FAFC",
              fontFamily: 'Menlo, Monaco, Consolas, "Liberation Mono", monospace',
              fontSize: 21,
              fontWeight: 700,
              letterSpacing: "0.06em",
              whiteSpace: "nowrap"
            }}
          >
            {badge.text}
          </div>
        );
      })}

      {/* Synchronized Word-Level Captions anchored at y = 1420px */}
      {activePhrase ? (
        <div
          style={{
            position: "absolute",
            top: 1420,
            left: "50%",
            width: 920,
            transform: `translate(-50%, -50%) translateY(${(1 - phraseSpring) * 12}px)`,
            opacity: phraseSpring,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10
          }}
        >
          {activeBeat?.label ? (
            <div
              style={{
                padding: "4px 16px",
                borderRadius: 999,
                backgroundColor: "rgba(15, 23, 42, 0.86)",
                border: "1px solid rgba(56, 189, 248, 0.55)",
                color: "#7DD3FC",
                fontFamily: 'Menlo, Monaco, Consolas, "Liberation Mono", monospace',
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: "0.08em"
              }}
            >
              {activeBeat.label.toUpperCase()}
            </div>
          ) : null}

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              alignItems: "center",
              gap: "8px 14px",
              padding: "20px 30px",
              borderRadius: 24,
              backgroundColor: "rgba(9, 13, 24, 0.86)",
              border: "1.5px solid rgba(148, 163, 184, 0.24)",
              boxShadow: "0 14px 40px rgba(0, 0, 0, 0.55)"
            }}
          >
            {activePhrase.words.map((w, idx) => {
              const wStartFrame = Math.round(w.start_sec * fps);
              const wSpr = spring({
                frame: Math.max(0, frame - wStartFrame),
                fps,
                config: { damping: 200 }
              });
              const isActive = t >= w.start_sec && t < w.end_sec;
              const isSpoken = t >= w.end_sec;
              const color = isActive
                ? "#38BDF8"
                : isSpoken
                  ? "#F8FAFC"
                  : w.highlight
                    ? "#E0F2FE"
                    : "rgba(248, 250, 252, 0.72)";
              const scale = isActive ? 1 + 0.08 * wSpr : 1;

              return (
                <span
                  key={`${w.start_sec}_${idx}`}
                  style={{
                    color,
                    fontSize: 48,
                    fontWeight: 800,
                    lineHeight: 1.2,
                    letterSpacing: "-0.01em",
                    display: "inline-block",
                    transform: `scale(${scale})`,
                    textShadow: isActive ? "0 0 18px rgba(56, 189, 248, 0.55)" : "0 2px 8px rgba(0,0,0,0.65)"
                  }}
                >
                  {w.word}
                </span>
              );
            })}
          </div>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
