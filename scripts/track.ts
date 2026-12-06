// npm run track -- [slug] --from 0 --to 4.5 [--name paper]
//   → work/track-paper.json: A-roll-এ সাদা কাগজ/বোর্ডের চার কোণা, প্রতি ফ্রেমে (ক্যামেরা নড়লেও)
// কেন: PaperNote scene কাগজের উপর লেখা বসায় — ক্যামেরা জুম/সরলে লেখাও কাগজের সাথে সরে
// কীভাবে: উজ্জ্বল পিক্সেলের জোড়া-লাগা অংশ, যেটা ফ্রেমের কিনারা ছোঁয় না (দেয়াল/মেঝে ছোঁয়) — আগের ফ্রেমের কাছেরটা।
// কাগজ হারালে (কাট) সেখানেই থামে।
import { writeFileSync } from "node:fs";
import { readJson } from "./lib";
import { rgbFrames } from "./media";
import { maxArgs, opt, resolveSlug, vpath } from "./paths";

maxArgs(1);
const slug = resolveSlug(process.argv[2]);
const name = opt("name") ?? "paper";
const fromSec = Number(opt("from") ?? 0);
const toSec = Number(opt("to"));
if (!/^[a-z0-9-]+$/.test(name) || !isFinite(fromSec) || !isFinite(toSec) || toSec <= fromSec || toSec - fromSec > 20) {
  console.error(`ব্যবহার: npm run track -- ${slug} --from 0 --to 4.5 [--name paper]   (সর্বোচ্চ ২০ সেকেন্ড)`);
  process.exit(1);
}
const project = readJson<{ aroll: string; fps: number; width: number; height: number }>(vpath(slug, "project.json"));
const W = 960;
const H = Math.round((W * project.height) / project.width / 2) * 2;
const buf = rgbFrames(vpath(slug, project.aroll), fromSec, toSec, W, H);
const N = Math.floor(buf.length / (W * H * 3));
const startFrame = Math.round(fromSec * project.fps);

type Blob = { area: number; cx: number; cy: number; quad: number[] };
const lum = new Uint8Array(W * H);
const seen = new Int32Array(W * H);
const stack = new Int32Array(W * H);

const blobs = (k: number): Blob[] => {
  const o = k * W * H * 3;
  // ছবির অংশ (পাশের কালো বার বাদ): কালো নয় এমন কলাম/সারি
  let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let i = 0; i < W * H; i++) {
    const r = buf[o + i * 3], g = buf[o + i * 3 + 1], b = buf[o + i * 3 + 2];
    const l = (r + g + b) / 3;
    // উজ্জ্বল আর প্রায় রংহীন (কাগজ সাদা/ধূসর; কাঠ, ত্বক রঙিন)
    lum[i] = l > 150 && Math.max(r, g, b) - Math.min(r, g, b) < 45 ? 1 : 0;
    if (l > 24) {
      const x = i % W, y = (i / W) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  seen.fill(0);
  const out: Blob[] = [];
  for (let s = 0; s < W * H; s++) {
    if (!lum[s] || seen[s]) continue;
    let n = 0, top = 0, sx = 0, sy = 0, edge = false;
    let tl = [0, 0, Infinity], tr = [0, 0, -Infinity], br = [0, 0, -Infinity], bl = [0, 0, Infinity];
    stack[top++] = s;
    seen[s] = 1;
    while (top) {
      const i = stack[--top];
      const x = i % W, y = (i / W) | 0;
      n++;
      sx += x;
      sy += y;
      if (x <= x0 + 1 || x >= x1 - 1 || y <= y0 + 1 || y >= y1 - 1) edge = true;
      if (x + y < tl[2]) tl = [x, y, x + y];
      if (x + y > br[2]) br = [x, y, x + y];
      if (x - y > tr[2]) tr = [x, y, x - y];
      if (x - y < bl[2]) bl = [x, y, x - y];
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1])
        if (j >= 0 && lum[j] && !seen[j]) {
          seen[j] = 1;
          stack[top++] = j;
        }
    }
    if (edge || n < 400) continue;
    const pct = (p: number[]) => [(p[0] / W) * 100, (p[1] / H) * 100];
    out.push({ area: n, cx: sx / n, cy: sy / n, quad: [...pct(tl), ...pct(tr), ...pct(br), ...pct(bl)] });
  }
  return out;
};

const quads: number[][] = [];
let prev: Blob | null = null;
for (let k = 0; k < N; k++) {
  const c = blobs(k);
  let pick: Blob | undefined;
  if (!prev) pick = c.sort((a, b) => b.area - a.area)[0];
  else {
    const p: Blob = prev;
    pick = c
      .filter((b) => b.area > p.area * 0.6 && b.area < p.area * 1.6 && Math.hypot(b.cx - p.cx, b.cy - p.cy) < W * 0.08)
      .sort((a, b) => Math.hypot(a.cx - p.cx, a.cy - p.cy) - Math.hypot(b.cx - p.cx, b.cy - p.cy))[0];
  }
  if (!pick) break;
  quads.push(pick.quad);
  prev = pick;
}
if (!quads.length) {
  console.error(`✗ ${fromSec}s-এ কোনো সাদা কাগজ পাওয়া যায়নি (কিনারা ছোঁয় না এমন উজ্জ্বল অংশ)`);
  process.exit(1);
}
// কাঁপুনি কমাতে: ৫ ফ্রেমের চলমান গড়
const smooth = quads.map((_, k) => {
  const win = quads.slice(Math.max(0, k - 2), k + 3);
  return quads[k].map((_, j) => Math.round((win.reduce((s, q) => s + q[j], 0) / win.length) * 100) / 100);
});
const file = vpath(slug, "work", `track-${name}.json`);
writeFileSync(file, JSON.stringify({ fps: project.fps, from: startFrame, quads: smooth }) + "\n");
const endSec = (startFrame + quads.length) / project.fps;
console.log(`✓ ${quads.length}টা ফ্রেমে কাগজ পাওয়া গেছে (${fromSec.toFixed(2)}s–${endSec.toFixed(2)}s)${quads.length < N ? " — এরপর হারিয়েছে (কাট?)" : ""} → ${file}`);
console.log(`ব্যবহার (edit.json): { "scene": "PaperNote", "text": "নাম\\nঠিকানা", "track": "${name}" }`);
