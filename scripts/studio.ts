// npm run studio -- [slug]  → ব্রাউজারে প্রিভিউ
import { existsSync } from "node:fs";
import { resolveSlug, vpath } from "./paths";
import { props, remotionLive } from "./remotion";

const slug = resolveSlug(process.argv[2]);
if (!existsSync(vpath(slug, "timeline.json"))) console.warn(`⚠ timeline.json নেই — শুধু A-roll + ক্যাপশন দেখাবে। আগে: npm run plan -- ${slug}`);
console.log(`→ Studio: ${slug}  (Main = মূল মাপ, Vertical = ৯:১৬ Shorts, Feed = ৪:৫, Graphics = স্বচ্ছ লেয়ার)`);
// --force-new: আগের স্টুডিও (অন্য ভিডিওর slug নিয়ে) চালু থাকলে Remotion সেটাই খুলে দেয় — তাই সবসময় নতুন (খালি পোর্টে)
const passthrough = process.argv.slice(3).filter((a) => a !== "--force-new");
remotionLive(["studio", props(slug), "--force-new", ...passthrough]);
