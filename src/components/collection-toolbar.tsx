"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { fmt } from "@/i18n/config";
import { Icon } from "./icons";
import { useI18n } from "./i18n-provider";

export interface FilterGroup {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

/** Filter dropdowns, item count and sort, kept in the URL so links can be shared. */
export function CollectionToolbar({ groups, count }: { groups: FilterGroup[]; count: number }) {
  const { ui } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const bar = useRef<HTMLDivElement>(null);

  // Close an open dropdown when clicking elsewhere.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      bar.current?.querySelectorAll("details[open]").forEach((d) => {
        if (!d.contains(e.target as Node)) d.removeAttribute("open");
      });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  const selected = (key: string) => params.get(key)?.split(",").filter(Boolean) ?? [];
  const update = (key: string, values: string[]) => {
    const next = new URLSearchParams(params);
    if (values.length) next.set(key, values.join(","));
    else next.delete(key);
    next.delete("page");
    router.replace(`${pathname}?${next}`, { scroll: false });
  };
  const anyActive = groups.some((g) => selected(g.key).length);
  const sorts = ui.filters.sortOptions;

  return (
    <div className="toolbar" ref={bar}>
      <div className="toolbar-filters">
        {groups.map((g) => {
          const values = selected(g.key);
          return (
            <details key={g.key} className="filter">
              <summary>
                {g.label}
                {values.length > 0 && <span className="filter-count">{values.length}</span>}
                <Icon name="chevronDown" size={14} />
              </summary>
              <div className="filter-pop">
                {g.options.map((o) => (
                  <label key={o.value}>
                    <input
                      type="checkbox"
                      checked={values.includes(o.value)}
                      onChange={(e) => update(g.key, e.target.checked ? [...values, o.value] : values.filter((v) => v !== o.value))}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            </details>
          );
        })}
        {anyActive && (
          <button className="link-btn" onClick={() => router.replace(pathname, { scroll: false })}>
            {ui.filters.clear}
          </button>
        )}
      </div>
      <div className="toolbar-right">
        <span className="muted">{fmt(ui.filters.items, { n: count })}</span>
        <label className="sort">
          <span className="sr-only">{ui.filters.sort}</span>
          <select value={params.get("sort") ?? "featured"} onChange={(e) => update("sort", e.target.value === "featured" ? [] : [e.target.value])}>
            {Object.entries(sorts).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <Icon name="chevronDown" size={14} />
        </label>
      </div>
    </div>
  );
}
