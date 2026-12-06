import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { PopAt } from "../sfx";
import { theme } from "../theme";
import { FullBg, type SceneProps, useEnter, useExit, useIsVertical, useTopClear, useUnit } from "./common";

const BN = "০১২৩৪৫৬৭৮৯";
const toBn = (s: string) => s.replace(/\d/g, (d) => BN[Number(d)]);
const pad = (n: number) => String(n).padStart(2, "0");

// স্টপওয়াচ: শট শুরু হলে (start সেকেন্ডে) ০০:০০ থেকে গোনে, stopAt সেকেন্ডে থামে, তারপর "✓ done" — "timer চালু … এক মিনিটেও কম সময়ে done"-এর প্রমাণ
// start / stopAt = শটের শুরু থেকে সেকেন্ড; stopAt না দিলে শট শেষের ১.২ সেকেন্ড আগে থামে (done দেখার সময় থাকে)
export const Timer: React.FC<SceneProps<{ label?: string; doneText?: string; start?: number; stopAt?: number; bangla?: boolean }>> = ({
  label = "Timer",
  doneText = "done",
  start = 0.3,
  stopAt,
  bangla = true,
  mode,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, height } = useVideoConfig();
  const u = useUnit();
  const vertical = useIsVertical();
  const clear = useTopClear();
  const enter = useEnter(0, theme.pop);
  const exit = useExit();

  const startF = Math.round(start * fps);
  const stopF = Math.max(startF + fps, Math.min(durationInFrames - 1, Math.round((stopAt ?? durationInFrames / fps - 1.2) * fps)));
  const running = Math.min(frame, stopF) - startF;
  const elapsed = Math.max(0, running) / fps;
  const done = frame >= stopF;
  const doneIn = useEnter(stopF, theme.pop);

  const text = `${pad(Math.floor(elapsed / 60))}:${pad(Math.floor(elapsed % 60))}`;
  const shown = bangla ? toBn(text) : text;
  const color = done ? theme.color.accent2 : theme.color.accent;
  // সেকেন্ডের কাঁটা: প্রতি সেকেন্ডে এক পাক
  const sweep = (elapsed % 1) * 360;
  // চলার সময় খুব হালকা ধুকপুক (প্রতি সেকেন্ডে), থামলে স্থির
  const tick = done ? 0 : interpolate((elapsed % 1) * fps, [0, 4, 8], [1, 0, 0], { extrapolateRight: "clamp" });

  const full = mode === "full";
  const k = full ? 2.2 : 1; // full মোডে বড়
  const dial = 92 * u * k;
  const digit = 84 * u * k;

  const body = (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 * u * k }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 26 * u * k,
          padding: `${18 * u * k}px ${40 * u * k}px ${18 * u * k}px ${22 * u * k}px`,
          background: full ? "transparent" : theme.color.panel,
          borderRadius: 999,
          border: full ? "none" : `${4 * u}px solid ${color}`,
          transform: `scale(${(0.7 + 0.3 * enter) * (1 + 0.025 * tick)})`,
        }}
      >
        {/* ডায়াল: চলার সময় কাঁটা ঘোরে, থামলে ✓ */}
        <svg width={dial} height={dial} viewBox="0 0 100 100" style={{ flexShrink: 0 }}>
          <rect x="42" y="0" width="16" height="10" rx="3" fill={color} />
          <circle cx="50" cy="56" r="40" fill="none" stroke={theme.color.muted} strokeOpacity={0.35} strokeWidth="9" />
          <circle
            cx="50"
            cy="56"
            r="40"
            fill="none"
            stroke={color}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${(done ? 1 : sweep / 360) * 251.3} 251.3`}
            transform="rotate(-90 50 56)"
          />
          {done ? (
            <path d="M33 57 L45 69 L68 44" fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: doneIn }} />
          ) : (
            <line x1="50" y1="56" x2="50" y2="26" stroke={theme.color.text} strokeWidth="7" strokeLinecap="round" transform={`rotate(${sweep} 50 56)`} />
          )}
        </svg>
        <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
          <div style={{ fontSize: 26 * u * k, color: theme.color.muted, fontWeight: 600 }}>{label}</div>
          {/* প্রতিটা অঙ্ক সমান চওড়া — গোনার সময় লেখা নাচে না (অঙ্ক আর ":" যুক্তাক্ষর নয়, ভাগ করা নিরাপদ) */}
          <div style={{ fontSize: digit, fontWeight: 700, color, display: "flex" }}>
            {[...shown].map((ch, i) => (
              <span key={i} style={{ display: "inline-block", width: ch === ":" ? "0.32em" : "0.62em", textAlign: "center" }}>
                {ch}
              </span>
            ))}
          </div>
        </div>
      </div>
      {done && (
        <div
          style={{
            fontSize: 40 * u * k,
            fontWeight: 700,
            color: theme.color.bg,
            background: theme.color.accent2,
            borderRadius: 999,
            padding: `${6 * u * k}px ${30 * u * k}px`,
            lineHeight: 1.3,
            opacity: doneIn,
            transform: `translateY(${(1 - doneIn) * -20 * u}px) scale(${0.6 + 0.4 * doneIn})`,
          }}
        >
          ✓ {doneText}
        </div>
      )}
      <PopAt frame={stopF} />
    </div>
  );

  if (full)
    return (
      <FullBg>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: exit }}>{body}</AbsoluteFill>
      </FullBg>
    );
  // overlay: উপরে মাঝখানে (খাড়ায় যোগাযোগ বারের নিচে) — মুখ/হাত সাধারণত মাঝে-নিচে থাকে
  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-start",
        alignItems: "center",
        paddingTop: Math.max(vertical ? 0.1 * height : 60 * u, clear),
        fontFamily: theme.font,
        color: theme.color.text,
        opacity: exit * Math.min(1, enter * 1.5),
      }}
    >
      {body}
    </AbsoluteFill>
  );
};
