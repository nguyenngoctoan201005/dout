"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "../Button";
import { cn } from "@ecommerce/lib/utils";

interface PaginationProps {
  current: number;
  total: number;
  onChange: (page: number) => void;
  className?: string;
}

function buildPageWindow(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i);
  }
  const pages: Array<number | "ellipsis"> = [0];
  const start = Math.max(1, current - 1);
  const end = Math.min(total - 2, current + 1);

  if (start > 1) pages.push("ellipsis");
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }
  if (end < total - 2) pages.push("ellipsis");
  pages.push(total - 1);
  return pages;
}

export function Pagination({ current, total, onChange, className }: PaginationProps) {
  if (total <= 1) return null;

  const items = buildPageWindow(current, total);

  return (
    <nav aria-label="Pagination" className={cn("flex items-center justify-center gap-2", className)}>
      <Button
        variant="outline"
        size="sm"
        aria-label="Previous page"
        disabled={current === 0}
        onClick={() => onChange(current - 1)}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      {items.map((item, idx) =>
        item === "ellipsis" ? (
          <span key={`e-${idx}`} className="px-1 text-gray-400 select-none" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-current={current === item ? "page" : undefined}
            onClick={() => onChange(item)}
            className={cn(
              "w-9 h-9 rounded-lg text-sm font-medium transition-colors",
              current === item
                ? "bg-primary-500 text-white"
                : "border border-gray-300 text-gray-700 hover:border-primary-500"
            )}
          >
            {item + 1}
          </button>
        )
      )}
      <Button
        variant="outline"
        size="sm"
        aria-label="Next page"
        disabled={current >= total - 1}
        onClick={() => onChange(current + 1)}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </nav>
  );
}
