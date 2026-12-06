import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BoxCaptions } from "../captions/BoxCaptions";
import { ShortsCaptions } from "../captions/ShortsCaptions";
import type { VideoProps } from "../data";
import { Scene } from "../scenes";
import { ShotLayoutContext } from "../scenes/common";
import { SfxContext } from "../sfx";
import { CAPTION_POSITION, frameKind, GFX_OVERLAY, type Timeline, type TimelineShot } from "../timeline-types";
import type { CaptionLine } from "../types";
import { ARollLayer } from "./ARollLayer";
import { BarClear, barProgress, barTop, BrandLayer } from "./Brand";
import { BRoll } from "./BRoll";
import { EndScreenBg } from "./EndScreen";
import { mapPoint } from "./geometry";
import { Music } from "./Music";

const BIG_CHANGE = ["motion", "motion+aroll", "split", "pip", "endscreen"];

// লেআউট বদলের whoosh, overlay গ্রাফিক্সের pop
const AutoSfx: React.FC<{ shots: TimelineShot[]; sfx: NonNullable<Timeline["sfx"]> }> = ({ shots, sfx }) => {
  const { fps } = useVideoConfig();
  const f = (ms: number) => Math.round((ms / 1000) * fps);
  return (
    <>
      {shots.map((s, i) => {
        if (!s.sfx) return null;
        const prev = shots[i - 1];
        const at = f(s.startMs);
        if (BIG_CHANGE.includes(s.layout) && prev && prev.layout !== s.layout)
          return (
            <Sequence key={i} from={Math.max(0, at - Math.round(fps * 0.2))} durationInFrames={Math.round(fps * 0.7)} layout="none" name={`#${s.index} whoosh`}>
              <Audio src={staticFile(sfx.whoosh)} volume={sfx.volume * 0.8} />
            </Sequence>
          );
        if (GFX_OVERLAY.includes(s.layout) && s.gfx && s.gfx.scene !== "BulletList")
          return (
            <Sequence key={i} from={at + 3} durationInFrames={Math.round(fps * 0.3)} layout="none" name={`#${s.index} pop`}>
              <Audio src={staticFile(sfx.pop)} volume={sfx.volume * 0.7} />
            </Sequence>
          );
        return null;
      })}
    </>
  );
};

const Captions: React.FC<{ lines: CaptionLine[]; timeline: Timeline }> = ({ lines, timeline }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const shot = timeline.shots.find((s) => ms >= s.startMs && ms < s.endMs);
  if (!shot || !shot.captions || timeline.captionStyle === "none" || shot.layout === "motion" || shot.layout === "motion+aroll") return null;
  // Shorts-এ end screen নেই (পুরো A-roll) — সেখানে ক্যাপশন থাকে
  if (shot.layout === "endscreen" && width > height) return null;
  const emphasis = timeline.captionEmphasis ?? true;
  const position = timeline.captionPosition ?? CAPTION_POSITION;
  const kind = frameKind(width, height);
  // পুরনো timeline.json-এ feed নেই — ডিফল্ট
  if (kind !== "horizontal") return <ShortsCaptions lines={lines} emphasis={emphasis} pos={position[kind] ?? CAPTION_POSITION[kind]} />;
  // যোগাযোগ বার দেখালে ক্যাপশন তার উপরে সরে যায় (আগে থেকেই উপরে থাকলে নড়ে না)
  const pos = position.horizontal;
  const lift = barProgress(timeline.brand, ms) * Math.max(0, barTop(Math.min(width / 1920, height / 1080)) - height * (1 - pos.y / 100));
  return (
    <BoxCaptions lines={lines} style={timeline.captionStyle === "highlight" ? "highlight" : "box"} rightInset={shot.layout === "pip" ? width * 0.3 : 0} lift={lift} emphasis={emphasis} pos={pos} />
  );
};

// Main (১৬:৯), Vertical (৯:১৬) আর Graphics (স্বচ্ছ) — তিনটাই এই একই এডিট থেকে
export const Edit: React.FC<VideoProps & { transparent?: boolean }> = ({ project, lines = [], timeline, transparent }) => {
  const { fps, width: W, height: H } = useVideoConfig();
  if (!project || !timeline) return null;
  const f = (ms: number) => Math.round((ms / 1000) * fps);
  const sfxEnabled = timeline.sfx;
  // ৪:৫ feed-এ ফুটেজের কোন অংশ থাকবে আলাদা করে বলা যায় (খাড়া ফুটেজের উপর-নিচ কাটা পড়ে)
  const focus = (frameKind(W, H) === "feed" && timeline.feedFocus) || timeline.arollFocus;
  // Callout-এর x,y আর LowerThird-এর y মূল ফ্রেমের জন্য লেখা — Shorts/feed-এ ফুটেজ অন্যভাবে বসে, তাই একই জিনিসের উপর সরিয়ে নিই
  const placed = (s: TimelineShot) => {
    if (!s.gfx || !GFX_OVERLAY.includes(s.layout)) return s.gfx;
    if (s.gfx.scene === "Callout") {
      // জিনিসটা কাটা পড়ে গেলে তীর বাদ — ভুল জায়গা দেখানোর চেয়ে ভালো
      const at = mapPoint(Number(s.gfx.x ?? 50), Number(s.gfx.y ?? 50), s, project, W, H, focus);
      return at ? { ...s.gfx, ...at } : undefined;
    }
    if (s.gfx.scene === "PaperNote" && s.gfx.track && typeof s.gfx.track === "object") {
      // কাগজের চার কোণা প্রতি ফ্রেমে — এই ফ্রেমের আকারে (Shorts/feed) সরিয়ে আনি; কাটা পড়লে সেই ফ্রেমে লেখা নেই
      const t = s.gfx.track as { start: number; quads: (number[] | null)[] };
      const quads = t.quads.map((q) => {
        if (!q) return null;
        const out: number[] = [];
        for (let i = 0; i < 8; i += 2) {
          const at = mapPoint(q[i], q[i + 1], s, project, W, H, focus);
          if (!at) return null;
          out.push(at.x, at.y);
        }
        return out;
      });
      return { ...s.gfx, track: { start: t.start, quads } };
    }
    if (s.gfx.scene === "LowerThird" && typeof s.gfx.y === "number") {
      // কার্ডের নিচের প্রান্ত ফুটেজের একই জায়গায়; ফ্রেমের বাইরে পড়লে নিজের ডিফল্ট জায়গায়
      const at = mapPoint(50, s.gfx.y, s, project, W, H, focus);
      return { ...s.gfx, y: at ? Math.min(95, Math.max(20, at.y)) : undefined };
    }
    return s.gfx;
  };

  return (
    <AbsoluteFill style={{ background: transparent ? undefined : "#000" }}>
      {!transparent && <ARollLayer src={`videos/${project.slug}/${project.aroll}`} shots={timeline.shots} focus={focus} grade={timeline.arollGrade} volume={timeline.arollGain} />}

      {timeline.shots.map((s) => {
        const from = f(s.startMs);
        const dur = Math.max(1, f(s.endMs) - from);
        const gfx = placed(s);
        return (
          <React.Fragment key={s.index}>
            {s.layout === "endscreen" && (
              <Sequence from={from} durationInFrames={dur} name={`#${s.index} end screen`}>
                <EndScreenBg text={timeline.endScreenText} />
              </Sequence>
            )}
            {s.broll && (
              <Sequence from={from} durationInFrames={dur} premountFor={fps} name={`#${s.index} B-roll ${s.broll.file}`}>
                <BRoll broll={s.broll} layout={s.layout} />
              </Sequence>
            )}
            {gfx && (
              <Sequence from={from} durationInFrames={dur} premountFor={fps} name={`#${s.index} ${gfx.scene}`}>
                <SfxContext.Provider value={sfxEnabled && s.sfx ? sfxEnabled : null}>
                  <ShotLayoutContext.Provider value={s.layout}>
                    {/* overlay: A-roll, B-roll আর PiP বক্স — সবার উপরে; full (motion): B-roll-এর স্তরে */}
                    <AbsoluteFill style={{ zIndex: GFX_OVERLAY.includes(s.layout) ? 40 : 20 }}>
                      <BarClear brand={timeline.brand} shot={s}>
                        <Scene gfx={gfx} mode={GFX_OVERLAY.includes(s.layout) ? "overlay" : "full"} />
                      </BarClear>
                    </AbsoluteFill>
                  </ShotLayoutContext.Provider>
                </SfxContext.Provider>
              </Sequence>
            )}
          </React.Fragment>
        );
      })}

      {timeline.brand && (
        <AbsoluteFill style={{ zIndex: 45 }}>
          <BrandLayer brand={timeline.brand} shots={timeline.shots} />
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{ zIndex: 50 }}>
        <Captions lines={lines} timeline={timeline} />
      </AbsoluteFill>
      {timeline.music && (
        // পুরনো timeline.json-এ music একটা অবজেক্ট ছিল
        <Music music={Array.isArray(timeline.music) ? timeline.music : [{ ...(timeline.music as object), startMs: 0, endMs: Infinity } as never]} lines={lines} shots={timeline.shots} />
      )}
      {sfxEnabled && <AutoSfx shots={timeline.shots} sfx={sfxEnabled} />}
    </AbsoluteFill>
  );
};
