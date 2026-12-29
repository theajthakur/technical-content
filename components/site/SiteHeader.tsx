import Link from "next/link";
import { Suspense } from "react";
import { SITE } from "@/lib/site";
import { Container } from "./Container";
import { SearchForm } from "./SearchForm";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-surface">
      <Container className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 py-3">
        <Link href="/" className="flex min-h-11 items-center font-display text-xl font-bold">
          {SITE.name}
        </Link>
        <Suspense fallback={<div className="h-11 w-full sm:w-96" />}>
          <SearchForm />
        </Suspense>
      </Container>
    </header>
  );
}
