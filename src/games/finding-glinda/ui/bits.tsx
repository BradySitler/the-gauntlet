import type { ReactNode } from "react";

export function Section({ id, num, kicker, title, blurb, children }: { id: string; num: string; kicker: string; title: string; blurb?: string; children: ReactNode }) {
  return (
    <section id={id} className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="kicker mb-2">§ {num} {"//"} {kicker}</div>
      <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      {blurb && <p className="mt-2 max-w-2xl text-muted">{blurb}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function Avatar({ name, size = 40, hot = false }: { name: string; size?: number; hot?: boolean }) {
  return (
    <div
      className={`grid shrink-0 place-items-center rounded-full font-bold ${hot ? "bg-pink text-paper" : "bg-panel-2 text-pink-soft"}`}
      style={{ width: size, height: size, fontSize: size * 0.42, border: "1px solid var(--line)" }}
      aria-hidden
    >
      {name === "Unknown" ? "?" : name.trim().charAt(0).toUpperCase()}
    </div>
  );
}

export function names(list: string[]) {
  if (list.length === 0) return "Nobody yet";
  if (list.length === 1) return list[0];
  return `${list.slice(0, -1).join(", ")} & ${list[list.length - 1]}`;
}

export function GlindaMark({ className = "" }: { className?: string }) {
  // A simple crowned-blob mark for Glinda.
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden>
      <defs>
        <radialGradient id="gb" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#e7b9d6" />
          <stop offset="70%" stopColor="#8a3d74" />
          <stop offset="100%" stopColor="#3d1a33" />
        </radialGradient>
      </defs>
      <path d="M38 34 L46 18 L56 30 L64 14 L72 30 L82 18 L86 34 Z" fill="#f5c66b" />
      <ellipse cx="62" cy="70" rx="38" ry="34" fill="url(#gb)" />
      <circle cx="49" cy="66" r="4.5" fill="#1a0f17" />
      <circle cx="75" cy="66" r="4.5" fill="#1a0f17" />
      <circle cx="50.5" cy="64.5" r="1.4" fill="#fff" />
      <circle cx="76.5" cy="64.5" r="1.4" fill="#fff" />
      <path d="M56 79 Q62 85 68 79" stroke="#1a0f17" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="40" cy="78" r="5" fill="#c58bb2" opacity=".7" />
      <circle cx="84" cy="78" r="5" fill="#c58bb2" opacity=".7" />
    </svg>
  );
}
