"use client";
import { useState } from "react";
import { QUICK_RULES, RULES, type RuleItem } from "../rules";
import { Section } from "./bits";

function Items({ items, depth = 0 }: { items: RuleItem[]; depth?: number }) {
  return (
    <ol className={depth === 0 ? "space-y-3" : "mt-2 space-y-2 border-l border-line pl-4"}>
      {items.map((it, i) => (
        <li key={i} className="flex gap-3">
          {depth === 0 && <span className="num pt-0.5 text-xs text-pink">{String(i + 1).padStart(2, "0")}</span>}
          <div className={depth === 0 ? "" : "text-sm text-muted"}>
            <span className={depth === 1 && it.sub ? "font-semibold text-text" : ""}>{it.text}</span>
            {it.sub && <Items items={it.sub} depth={depth + 1} />}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function RulesSection() {
  const [tab, setTab] = useState(RULES[0].id);
  const active = RULES.find((r) => r.id === tab)!;
  return (
    <Section id="rules" num="00" kicker="The rulebook" title="The Rules" blurb="Read them. Know them. Ignorance will not save you from the Game Master.">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {QUICK_RULES.map((q) => (
          <div key={q.time} className="panel p-4">
            <div className="num text-2xl font-bold text-pink">{q.time}</div>
            <div className="mt-1 text-sm text-muted">{q.text}</div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
        {RULES.map((r) => (
          <button key={r.id} className="chip shrink-0" data-on={r.id === tab} onClick={() => setTab(r.id)}>
            {r.title}
          </button>
        ))}
      </div>
      <div className="panel mt-4 p-5 sm:p-6">
        <div className="kicker">§ {active.title}</div>
        <p className="mt-1 mb-4 text-muted">{active.blurb}</p>
        <Items items={active.items} />
      </div>
    </Section>
  );
}
