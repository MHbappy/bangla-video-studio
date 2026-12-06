import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";
import { FullBg, type SceneProps, useEnter, useExit, useUnit } from "./common";

// ফুটেজের সাদা কাগজে হাতে লেখা (কলমের কালি) — যেমন দরজায় ঝোলানো কাগজে নাম।
// track = npm run track-এর কাগজের চার কোণা (প্রতি ফ্রেমে, ফ্রেমের %: বাঁ-উপর, ডান-উপর, ডান-নিচ, বাঁ-নিচ);
// plan এটা শটের সাথে জুড়ে দেয়, Edit.tsx Shorts/feed-এর ফ্রেমে সরিয়ে আনে। ক্যামেরা নড়লে লেখাও কাগজের সাথে নড়ে।
// overlay: কাগজের উপর; ট্র্যাক যেখানে শেষ (কাট) সেখানে লেখাও নেই। full: মাঝখানে একটা কাগজের পাতা।
export type PaperTrack = { start: number; quads: (number[] | null)[] };

// কাগজের মাপ (A4-এর মতো খাড়া) — লেখা এই বাক্সে সাজিয়ে পুরো বাক্সটা কাগজের চার কোণায় বসানো হয়
const BW = 1000;
const BH = 1414;

// (0,0)-(w,h) আয়তকে চার বিন্দুর চতুর্ভুজে নেওয়ার homography → CSS matrix3d
const solve = (A: number[][], b: number[]): number[] => {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c || !M[c][c]) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / (r[i] || 1));
};
const quadMatrix = (w: number, h: number, q: number[]): string => {
  const src = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  const A: number[][] = [];
  const b: number[] = [];
  src.forEach(([x, y], i) => {
    const [u, v] = [q[i * 2], q[i * 2 + 1]];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  });
  const [a, bb, c, d, e, f, g, hh] = solve(A, b);
  return `matrix3d(${a},${d},0,${g},${bb},${e},0,${hh},0,0,1,0,${c},${f},0,1)`;
};

const Ink: React.FC<{ lines: string[]; size: number }> = ({ lines, size }) => (
  <div
    style={{
      width: BW,
      height: BH,
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
      textAlign: "center",
      padding: "0 70px",
      boxSizing: "border-box",
      fontFamily: theme.handFont,
      fontWeight: 600,
      color: theme.color.ink,
      lineHeight: 1.35,
    }}
  >
    {lines.map((l, i) => (
      <div key={i} style={{ fontSize: (i === 0 ? 190 : 120) * size, marginTop: i ? 30 * size : 0 }}>
        {l}
      </div>
    ))}
  </div>
);

export const PaperNote: React.FC<SceneProps<{ text?: string; track?: PaperTrack; size?: number }>> = ({ text = "", track, size = 1, mode }) => {
  const frame = useCurrentFrame();
  const { width: W, height: H } = useVideoConfig();
  const u = useUnit();
  const enter = useEnter(0);
  const exit = useExit();
  const lines = String(text)
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return null;

  if (mode === "full") {
    const k = (H * 0.55) / BH;
    return (
      <FullBg>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: exit }}>
          <div
            style={{
              width: BW * k,
              height: BH * k,
              background: "#F4F4F0",
              borderRadius: 6 * u,
              boxShadow: `0 ${20 * u}px ${60 * u}px rgba(0,0,0,0.45)`,
              transform: `rotate(-4deg) translateY(${(1 - enter) * 40 * u}px)`,
              opacity: enter,
              overflow: "hidden",
            }}
          >
            <div style={{ transform: `scale(${k})`, transformOrigin: "0 0" }}>
              <Ink lines={lines} size={size} />
            </div>
          </div>
        </AbsoluteFill>
      </FullBg>
    );
  }

  const q = track?.quads?.[frame - (track?.start ?? 0)];
  if (!q || q.length !== 8) return null;
  const px = q.map((v, i) => (v / 100) * (i % 2 ? H : W));
  // blur বাক্সের নিজের মাপে লাগে (পরে ছোট হয়) — পর্দায় ~১px নরম রাখতে স্কেল দিয়ে ভাগ
  const scale = Math.max(0.01, Math.hypot(px[2] - px[0], px[3] - px[1]) / BW);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          transformOrigin: "0 0",
          transform: quadMatrix(BW, BH, px),
          // কাগজের ছায়া/ভাঁজ লেখার ভেতর দিয়ে দেখা যায়; ফুটেজের মতো একটু নরম
          mixBlendMode: "multiply",
          opacity: 0.92,
          filter: `blur(${(0.7 * u) / scale}px)`,
        }}
      >
        <Ink lines={lines} size={size} />
      </div>
    </AbsoluteFill>
  );
};
