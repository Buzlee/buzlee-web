"use client";

import { useMemo, useState } from "react";
import { SearchInput } from "@/features/admin/components/search-input";
import { ChoiceChips } from "./choice-chips";

export type ChipPickerItem = { id: string; name: string; count?: number };

/**
 * Multi-select chip list with the app's "pin selected to the top, then show
 * N with a `+n more` toggle" behaviour, plus a search box once the list is
 * longer than N.
 */
export function ChipPicker({
  items,
  selectedIds,
  onToggle,
  visibleCount,
  search,
  onSearch,
  searchPlaceholder,
  leading,
  labelPrefix = "",
  maxSelected,
  disabled = false,
  "aria-label": ariaLabel,
}: {
  /** `count` is shown after the name when present (tag facets). */
  items: ChipPickerItem[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  visibleCount: number;
  search: string;
  onSearch: (value: string) => void;
  searchPlaceholder: string;
  leading?: React.ReactNode;
  labelPrefix?: string;
  /** Ignore new selections once this many are picked. */
  maxSelected?: number;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const query = search.trim().toLowerCase();

  const sorted = useMemo(() => {
    const filtered = query
      ? items.filter((item) => item.name.toLowerCase().includes(query))
      : items;
    const selected = filtered.filter((item) => selectedIds.includes(item.id));
    const unselected = filtered.filter(
      (item) => !selectedIds.includes(item.id),
    );
    return [...selected, ...unselected];
  }, [items, query, selectedIds]);

  // Selected items always stay visible, however many there are.
  const collapsedCount = Math.max(
    visibleCount,
    sorted.filter((item) => selectedIds.includes(item.id)).length,
  );
  const visible = expanded || query ? sorted : sorted.slice(0, collapsedCount);
  const hiddenCount = sorted.length - collapsedCount;

  return (
    <div className="flex flex-col gap-3">
      {items.length > visibleCount ? (
        <SearchInput
          onChange={onSearch}
          placeholder={searchPlaceholder}
          value={search}
        />
      ) : null}
      <div className="flex flex-wrap gap-2">
        {leading}
        <ChoiceChips
          aria-label={ariaLabel}
          disabled={disabled}
          maxSelected={maxSelected}
          multiple
          onChange={(next) => {
            const changed =
              next.find((id) => !selectedIds.includes(id)) ??
              selectedIds.find((id) => !next.includes(id));
            if (changed) onToggle(changed);
          }}
          options={visible.map((item) => ({
            value: item.id,
            label:
              item.count === undefined
                ? `${labelPrefix}${item.name}`
                : `${labelPrefix}${item.name} · ${item.count}`,
          }))}
          value={selectedIds}
        />
        {!query && hiddenCount > 0 ? (
          <button
            className="inline-flex h-8 items-center rounded-full border border-border bg-card px-3.5 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            onClick={() => setExpanded((open) => !open)}
            type="button"
          >
            {expanded ? "Show less" : `+${hiddenCount} more`}
          </button>
        ) : null}
      </div>
      {query && sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing matches “{search.trim()}”.
        </p>
      ) : null}
    </div>
  );
}
