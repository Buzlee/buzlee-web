"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useTags, useTowns } from "@/entities/catalog/api/use-catalog";
import { ChipPicker } from "@/features/admin/flyer-wizard/ui/components/chip-picker";
import { ChoiceChips } from "@/features/admin/flyer-wizard/ui/components/choice-chips";
import type { TagFacet } from "../lib/tag-facets";
import { DATE_PRESETS, TIME_OF_DAY_OPTIONS } from "../model/filter-types";
import { useFilterStore } from "../model/use-filter-state";

const VISIBLE_TAG_COUNT = 8;
const VISIBLE_TOWN_COUNT = 6;
const ALL = "__all__";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  );
}

/**
 * Web port of the app's `FilterSheet` (tags, date preset / specific date,
 * time of day, towns) backed by the same filter store. Category is a
 * single-select row on the screen header, as in the app's `ResidentHeader`.
 */
export function FilterSheet({
  open,
  onOpenChange,
  tagFacets,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Tags on the screen's flyers (every filter but tags applied), from `useTagFacetedFlyers`. */
  tagFacets: TagFacet[];
}) {
  const [tagSearch, setTagSearch] = useState("");
  const [townSearch, setTownSearch] = useState("");
  const { data: allTags = [] } = useTags();
  const { data: towns = [] } = useTowns();

  const selectedTagIds = useFilterStore((s) => s.selectedTagIds);
  const selectedTownIds = useFilterStore((s) => s.selectedTownIds);
  const datePreset = useFilterStore((s) => s.datePreset);
  const dateRange = useFilterStore((s) => s.dateRange);
  const timeOfDay = useFilterStore((s) => s.timeOfDay);
  const toggleTagId = useFilterStore((s) => s.toggleTagId);
  const toggleTownId = useFilterStore((s) => s.toggleTownId);
  const setTownIds = useFilterStore((s) => s.setTownIds);
  const setDatePreset = useFilterStore((s) => s.setDatePreset);
  const setDateRange = useFilterStore((s) => s.setDateRange);
  const setTimeOfDay = useFilterStore((s) => s.setTimeOfDay);
  const clearAll = useFilterStore((s) => s.clearAll);
  const hasActiveFilters = useFilterStore((s) => s.hasActiveFilters);

  const specificDate = dateRange.from ? dateRange.from.slice(0, 10) : "";

  // Only tags on the flyers this screen shows. A selected tag that no longer
  // matches anything stays listed with a zero count so it can be turned off.
  const tagOptions = useMemo(() => {
    const offered = new Set(tagFacets.map((facet) => facet.id));
    const stale: TagFacet[] = selectedTagIds
      .filter((id) => !offered.has(id))
      .map((id) => ({
        id,
        name: allTags.find((t) => t.id === id)?.name ?? "",
        count: 0,
      }))
      .filter((facet) => facet.name);
    return [...stale, ...tagFacets];
  }, [tagFacets, selectedTagIds, allTags]);

  function handleClearAll() {
    clearAll();
    setTagSearch("");
    setTownSearch("");
  }

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-[440px]">
        <SheetHeader className="border-b border-border">
          <SheetTitle>Filter by</SheetTitle>
          <SheetDescription>
            The same filters residents use in the app.
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
          <Section title="Tags">
            {tagOptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No tags on the events that match your filters.
              </p>
            ) : null}
            <ChipPicker
              items={tagOptions}
              labelPrefix="#"
              onSearch={setTagSearch}
              onToggle={toggleTagId}
              search={tagSearch}
              searchPlaceholder="Search tags"
              selectedIds={selectedTagIds}
              visibleCount={VISIBLE_TAG_COUNT}
            />
          </Section>

          <Section title="Date">
            <ChoiceChips
              onChange={(next) =>
                setDatePreset(next === datePreset ? "all" : next)
              }
              options={DATE_PRESETS.map((preset) => ({
                value: preset.value,
                label: preset.label,
              }))}
              value={datePreset === "all" ? null : datePreset}
            />
            <div className="flex flex-col gap-2">
              <label
                className="text-sm font-medium text-foreground"
                htmlFor="discovery-filter-date"
              >
                Specific date
              </label>
              <DatePicker
                clearable
                id="discovery-filter-date"
                onChange={(d) => {
                  if (d) setDateRange(`${d}T00:00:00`, `${d}T23:59:59`);
                  else setDateRange(null, null);
                }}
                placeholder="Any date"
                value={specificDate}
              />
            </div>
          </Section>

          <Section title="Time of day">
            <ChoiceChips
              onChange={(next) =>
                setTimeOfDay(next === timeOfDay ? null : next)
              }
              options={TIME_OF_DAY_OPTIONS.map((option) => ({
                value: option.value,
                label: option.label,
              }))}
              value={timeOfDay}
            />
          </Section>

          {towns.length > 0 ? (
            <Section title="Town">
              <ChipPicker
                items={towns}
                leading={
                  <ChoiceChips
                    onChange={() => setTownIds([])}
                    options={[{ value: ALL, label: "All" }]}
                    value={selectedTownIds.length === 0 ? ALL : null}
                  />
                }
                onSearch={setTownSearch}
                onToggle={toggleTownId}
                search={townSearch}
                searchPlaceholder="Search towns"
                selectedIds={selectedTownIds}
                visibleCount={VISIBLE_TOWN_COUNT}
              />
            </Section>
          ) : null}
        </div>

        <SheetFooter className="flex-row justify-between border-t border-border">
          <Button
            disabled={!hasActiveFilters()}
            onClick={handleClearAll}
            type="button"
            variant="ghost"
          >
            Clear all
          </Button>
          <Button
            className="bg-foreground text-background hover:bg-foreground/90"
            onClick={() => onOpenChange(false)}
            type="button"
          >
            Done
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
