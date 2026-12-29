"use client";

import { Search } from "lucide-react";
import Form from "next/form";
import { useSearchParams } from "next/navigation";

export function SearchForm() {
  const query = useSearchParams().get("q") ?? "";
  return (
    <Form action="/" role="search" className="relative w-full sm:w-96">
      <Search aria-hidden className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-ink-soft" />
      <input
        key={query}
        type="search"
        name="q"
        defaultValue={query}
        maxLength={80}
        aria-label="Search courses"
        placeholder="Search courses"
        className="h-11 w-full rounded-lg border border-line-strong bg-surface pl-10 pr-3 placeholder:text-ink-soft"
      />
    </Form>
  );
}
