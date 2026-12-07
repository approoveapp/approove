"use client";

import { useTr } from "@/components/v2/use-tr";
import { cn } from "@/lib/utils";
import { STATE_FILTERS, filterOf, type StateFilter } from "@/components/clients/types";
import { postState } from "@/lib/post-state";
import styles from "@/components/clients/clients.module.css";

/** "Todas 20 · Em produção 9 · …": o mesmo filtro no calendário e na lista. */
export function StateFilterChips({
  posts,
  value,
  onChange,
}: {
  posts: Array<{ status?: string | null; productionStage?: string | null }>;
  value: StateFilter;
  onChange: (value: StateFilter) => void;
}) {
  const { tr } = useTr();
  const counts = { production: 0, client: 0, adjust: 0, ok: 0 };
  for (const post of posts) counts[filterOf(postState(post))] += 1;

  return (
    <div className={cn("a-fchips", styles.fwrap)} role="group" aria-label={tr("Filtrar por situação", "Filter by status")}>
      <button type="button" className="a-fchip" aria-pressed={value === "all"} onClick={() => onChange("all")}>
        {tr("Todas", "All")} <span className="n">{posts.length}</span>
      </button>
      {STATE_FILTERS.map((filter) => (
        <button
          key={filter.value}
          type="button"
          className="a-fchip"
          aria-pressed={value === filter.value}
          onClick={() => onChange(value === filter.value ? "all" : filter.value)}
        >
          <i className="a-dot" style={{ background: filter.color }} />
          {tr(filter.pt, filter.en)} <span className="n">{counts[filter.value]}</span>
        </button>
      ))}
    </div>
  );
}
