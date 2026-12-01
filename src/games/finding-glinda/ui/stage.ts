"use client";
import type { gsap } from "./gsap";
import { introDone } from "./Intro";

/**
 * One animation at a time. Animations wait in line (lowest `order` first) and each plays only
 * after the one before it finishes, the opening scene is over and no tab swap is in progress.
 */
type Job = { anim: gsap.core.Animation; order: number };
const line: Job[] = [];
let running: Job | null = null;
let held = false;

function next() {
  if (running || held || !introDone()) return;
  const job = line.shift();
  if (!job) return;
  running = job;
  job.anim.play(0).then(() => {
    if (running !== job) return;
    running = null;
    next();
  });
}

if (typeof window !== "undefined") window.addEventListener("glinda-intro-done", next);

/** Queue a paused animation. Returns a cleanup that drops it (call it when the animation is reverted). */
export function enqueue(anim: gsap.core.Animation, order = 0) {
  anim.pause();
  const job = { anim, order };
  const i = line.findIndex((j) => j.order > order);
  line.splice(i < 0 ? line.length : i, 0, job);
  // Wait for the rest of this render's animations to queue up before starting.
  Promise.resolve().then(next);
  return () => {
    const at = line.indexOf(job);
    if (at >= 0) line.splice(at, 1);
    if (running === job) {
      running = null;
      next();
    }
  };
}

/** A tab swap is under way: hold everything until the new file is open. */
export function holdStage() {
  held = true;
}

export function openStage() {
  held = false;
  next();
}
