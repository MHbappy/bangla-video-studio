# Bangla Video Studio — Claude-এর নির্দেশনা

পুনর্ব্যবহারযোগ্য টেমপ্লেট: প্রতিটা ভিডিও `media/videos/<slug>/`-এ, শেয়ার্ড রিসোর্স `media/library/`-এ।
ব্যবহারকারী A-roll আগেই কেটে আনেন, সাথে একই কাটের লেখা (SRT/VTT, সময়সহ) — **Claude কাটবে না, ট্রান্সক্রাইবও হয় না।** Claude-এর কাজ: বানান ঠিক, শট প্ল্যান, scene, রেন্ডার চালানো।
সব কিছু শুধু Node-এ চলে (Mac/Windows/Linux) — সিস্টেম ffmpeg ধরে নেবে না (`scripts/media.ts` Remotion-এর ffmpeg ব্যবহার করে), কমান্ড npm script দিয়ে চালাবে।

## ফ্লো (slug না দিলে `media/.current`-এর ভিডিও)
| ধাপ | কে | কমান্ড / Skill |
|---|---|---|
| ১ নতুন ভিডিও + লেখা | কমান্ড | `npm run new -- <slug> <video> [<file.srt\|vtt>]` · লেখা পরে/বদলাতে: `npm run import -- <slug> <file>` |
| ২ বানান ঠিক → `transcript.json` | Claude | Skill **bangla-caption-fix** |
| ৩ ক্যাপশন লাইন | কমান্ড | `npm run finalize -- <slug>` |
| ৪ শট প্ল্যান → `edit.json` | Claude | Skill **bangla-video-edit-plan** (আগে `npm run assets`) |
| ৫ যাচাই → `timeline.json` | কমান্ড | `npm run plan -- <slug>` (error নিজে ঠিক করবে) |
| ৬ রিভিউ | ব্যবহারকারী | `npm run studio -- <slug>` (Claude এক শটের ছবি দেখে: `npm run frame -- <slug> --shot N [--format shorts\|feed]`) |
| ৭ রেন্ডার | কমান্ড | `npm run render -- <slug> [--format main\|shorts\|feed\|graphics\|all — কয়েকটা: `main,feed`] [--from s --to s] [--fast]` |
| ৮ থাম্বনেইল | Claude | `npm run thumbs -- <slug>` → ফ্রেম বেছে `--pick N --title "…"` (Skill **bangla-video-edit-plan**) |
| ৯ Facebook ক্যাপশন (ধাপ ৩-এর সাথেই, নিজে থেকে) | Claude | `output/facebook.txt` — হুক, ডিটেইলস, দাম, অর্ডারের উপায়, হ্যাশট্যাগ; তথ্য শুধু লেখা/notes/brand.json থেকে (Skill **bangla-video-edit-plan**) |

ব্যবহারকারীর স্থায়ী পছন্দ (আগে-এডিট করা ফুটেজ, গ্রাফিক্স শুধু দাম আর timer-এ, zoom/punch নেই, মিউজিক শোনা যাবে, শুধু Shorts) — Skill **bangla-video-edit-plan**-এর "standing preferences"; না বললেও মানবে। রেন্ডারের ঠিক আগে সবসময় `npm run plan` (ব্র্যান্ড/ফোন বদল তখনই ঢোকে)।
"নতুন ভিডিও প্রসেস করো" → ১–৫ নিজে চালাবে, আর ক্যাপশন (ধাপ ৩) হলেই সাথে ধাপ ৯-এর `output/facebook.txt`ও বানাবে — লেখা বদলালে আবার (লেখা না থাকলে ব্যবহারকারীর কাছে SRT/VTT চাইবে), তারপর রিভিউয়ের জন্য থামবে। রেন্ডার দীর্ঘ — চালানোর আগে জানাবে।
নতুন মোশন scene → Skill **remotion-scene-builder**।

**রিসোর্স ম্যানেজার** (`npm run ui`, `scripts/ui.ts` + `ui/index.html`): ব্যবহারকারী ব্রাউজার থেকে ব্র্যান্ড তথ্য, লোগো/QR, মিউজিক, B-roll, নতুন ফুটেজ আর তার লেখা (SRT/VTT) দেন — সব ঠিক ফোল্ডারেই যায়। প্রতি ভিডিওর `notes.md` = ব্যবহারকারীর নির্দেশনা (বিষয়, নাম, দাম, কোথায় কী) — ধাপ ২ আর ৪-এ পড়বে। "<slug> প্রসেস করো" বললে `work/raw.json` থাকলে ধাপ ২ থেকে শুরু।

## ফাইল (প্রতি ভিডিও)
`aroll.*` · `project.json` · `work/source.srt|vtt` (ব্যবহারকারীর মূল লেখা) + `work/raw.json` (import) · `transcript.json` (Claude) · `captions.json` + `captions-index.txt` (finalize) ·
`edit.json` (Claude/ব্যবহারকারী) · `notes.md` (ব্যবহারকারীর নির্দেশনা) · `timeline.json` + `assets.json` (plan) · `broll/`, `music/` (এই ভিডিওর) · `output/` (final.mp4, shorts.mp4, graphics.mov, captions.srt, chapters.txt, thumbs/, thumbnail.jpg, facebook.txt)

B-roll/মিউজিকের নাম আগে ভিডিওর ফোল্ডারে, না পেলে `media/library/`-এ খোঁজা হয়। SFX: `media/library/sfx/whoosh.wav`, `pop.wav`।
ব্র্যান্ড (লোগো, যোগাযোগ বার, QR): `media/library/brand/brand.json` + ছবি; এক ভিডিওতে বদল → `edit.json`-এ `brand`। কোড: `src/main/Brand.tsx`।
ক্যাপশন / মোশন গ্রাফিক্স+SFX চালু-বন্ধ: রিসোর্স ম্যানেজার → `brand.json`-এর `captions` / `graphics`; এক ভিডিওতে → `edit.json`-এ একই নাম (`scripts/plan.ts` বন্ধ হলে gfx বাদ দেয়, motion শট → aroll)।
৯:১৬-এ উপরের লোগো/বার `brand.verticalTop` % নিচে বসে (ডিফল্ট 14 — Reels-এর আইকনের নিচে); মুখ ফ্রেমের উপরে থাকলে সেই ভিডিওর `edit.json`-এ `"brand": { "verticalTop": 0 }`।
৪:৫ feed ভার্সন (`--format feed` → `output/feed.mp4`, 1080×1350): খাড়া ফুটেজের উপর-নিচ কাটা পড়ে — কোন অংশ থাকবে `edit.json`-এর `feedFocus` (না দিলে `arollFocus`); LowerThird-এর `y` আর Callout ফুটেজের সাথে সরে। খাড়া ফুটেজে ব্যবহারকারী সাধারণত দুটো চান: `--format main,feed`। ধরন ঠিক করে `frameKind()` (`src/timeline-types.ts`)।
ক্যাপশনের জায়গা আর লেখার মাপ (x, y, size % — ১০০ স্বাভাবিক; ১৬:৯, ৯:১৬ ও ৪:৫ আলাদা): রিসোর্স ম্যানেজার → `brand.json`-এর `captionPosition`; এক ভিডিওতে বদল → `edit.json`-এ `captionPosition`। কোড: `src/captions/position.ts`।

## কোড মানচিত্র
- `src/main/Edit.tsx` — Main/Vertical/Graphics তিনটার রেন্ডারার; `geometry.ts` — লেআউটের জায়গা (১৬:৯ ও ৯:১৬)
- `src/scenes/` — TitleCard, ChapterCard, BulletList, StatCard, LowerThird, CTA, Callout, Compare, Offer (আগের দাম কেটে নতুন দাম), SpecTable, Review, Timer (স্টপওয়াচ — "timer চালু … done"), PaperNote (ফুটেজের সাদা কাগজে হাতে লেখা — আগে `npm run track -- <slug> --from s --to s` → `work/track-paper.json`)
- `src/theme.ts` — ব্র্যান্ড; `src/timeline-types.ts` — edit/timeline স্কিমা
- `scripts/` — পাইপলাইন; `docs/` — ব্যবহারকারীর গাইড

## একাধিক কম্পিউটার (GitHub)
git-এ: কোড, Skills, গাইড, `media/library/`। git-এ **নয়**: `media/videos/*` (ব্যবহারকারী ফোল্ডার কপি করে আনেন), `node_modules/`, `.env.local`, `media/.ui-key`।
নতুন কম্পিউটারে `node_modules/` না থাকলে আগে `npm install` → `npm run setup`।
সেটিং `.env`-এ — **git-এ যায়** (ব্যবহারকারীর সিদ্ধান্ত; `.gitignore`-এ ফেরত দেবে না, গোপন কিছু এতে লিখবে না): `PORT`, `BROWSER_EXECUTABLE`, `LAN=1` (রিসোর্স ম্যানেজার IP দিয়ে, গোপন কী-সহ লিংকে; কী `media/.ui-key`, git-এ নয়)। শুধু এক কম্পিউটারের মান → `.env.local` (git-এ নয়, `.env`-কে চাপা দেয়) — `VAR=x npm run …` লিখবে না (Windows-এ চলে না)।
`new`/`assets`/`plan` ফুটেজের ফরম্যাট নিয়ে ⚠ দিলে (HDR, ProRes, H.265), বা `import` লেখা নিয়ে ⚠ দিলে (লেখা আগে শেষ, সময় বাইরে) ব্যবহারকারীকে জানাবে।

## নিয়ম
- ব্যবহারকারীর `edit.json`/`transcript.json` টেস্টের জন্য বদলালে আগের অবস্থায় ফেরত দেবে।
- কোডে পথ সবসময় `path.join` / `scripts/paths.ts` দিয়ে; shell-নির্ভর কিছু (`&&`, `rm`, `cp`, env প্রিফিক্স) npm script-এ নয়।
- কোড বদলালে `npm run typecheck` এবং দরকারে demo-তে still রেন্ডার করে দেখে নেবে।
- উত্তর বাংলায়, সংক্ষেপে।
