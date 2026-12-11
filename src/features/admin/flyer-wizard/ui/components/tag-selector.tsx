"use client";

import { useState } from "react";
import { useTags } from "@/entities/catalog";
import { ChipPicker } from "./chip-picker";

const VISIBLE_TAG_COUNT = 12;

/**
 * Multi-select tag chips over the catalog `tags` table (the app's
 * `TagSelector` minus tag creation, which is an owner-side feature):
 * search, picked tags pinned first, the rest behind `+n more`.
 */
export function TagSelector({
  selectedTagIds,
  onTagsChange,
  maxTags,
  disabled = false,
}: {
  selectedTagIds: string[];
  onTagsChange: (tagIds: string[]) => void;
  maxTags: number;
  disabled?: boolean;
}) {
  const [search, setSearch] = useState("");
  const { data: tags = [], isLoading } = useTags();
  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading tags…</p>;
  }
  if (tags.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">No tags available yet.</p>
    );
  }
  const atLimit = selectedTagIds.length >= maxTags;
  return (
    <div className="flex flex-col gap-2">
      <ChipPicker
        aria-label="Tags"
        disabled={disabled}
        items={tags}
        labelPrefix="#"
        maxSelected={maxTags}
        onSearch={setSearch}
        onToggle={(id) =>
          onTagsChange(
            selectedTagIds.includes(id)
              ? selectedTagIds.filter((tagId) => tagId !== id)
              : [...selectedTagIds, id],
          )
        }
        search={search}
        searchPlaceholder="Search tags"
        selectedIds={selectedTagIds}
        visibleCount={VISIBLE_TAG_COUNT}
      />
      <p className="text-xs text-muted-foreground">
        {atLimit
          ? `Up to ${maxTags} tags — remove one to pick another.`
          : `${selectedTagIds.length} of ${maxTags} selected.`}
      </p>
    </div>
  );
}
