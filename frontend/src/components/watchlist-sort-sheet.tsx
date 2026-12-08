"use client";

import { Icon } from "@/components/icon";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { WatchlistSort } from "@/lib/watchlist-sort";

interface WatchlistSortSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: WatchlistSort;
  options: readonly WatchlistSort[];
  onSelect: (sort: WatchlistSort) => void;
}

export function WatchlistSortSheet({
  open,
  onOpenChange,
  value,
  options,
  onSelect,
}: WatchlistSortSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85vh]">
        <SheetHeader className="text-left">
          <SheetTitle>Sort by</SheetTitle>
          <SheetDescription className="sr-only">
            Choose how films are ordered. Each choice has one direction.
          </SheetDescription>
        </SheetHeader>
        <div role="listbox" aria-label="Sort by">
          {options.map((option) => {
            const selected =
              option.sort === value.sort && option.sortDir === value.sortDir;
            return (
              <button
                key={option.sort}
                type="button"
                role="option"
                aria-selected={selected}
                className="flex min-h-11 w-full items-center justify-between gap-3 border-b border-cb-divider py-3 text-left text-cb-text"
                onClick={() => {
                  onSelect(option);
                  onOpenChange(false);
                }}
              >
                <span>
                  <span className="block font-ui text-cb-ui">{option.label}</span>
                  <span className="block font-ui text-cb-caption text-cb-muted">
                    {option.hint}
                  </span>
                </span>
                {selected ? (
                  <span className="inline-flex items-center text-cb-teal">
                    <Icon name="check" size={18} />
                    <span className="sr-only">Selected</span>
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}
