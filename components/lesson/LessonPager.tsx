import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { buttonStyles } from "@/components/site/button-styles";
import { lessonHref } from "@/lib/courses/outline";
import type { OutlineUnit } from "@/lib/courses/types";

export function LessonPager({ slug, previous, next }: { slug: string; previous: OutlineUnit | null; next: OutlineUnit | null }) {
  if (!previous && !next) return null;
  return (
    <nav aria-label="Lessons" className="flex flex-wrap justify-between gap-3 border-t border-line pt-6">
      {previous && (
        <Link href={lessonHref(slug, previous.id)} className={buttonStyles({ className: "max-w-full shrink" })}>
          <ArrowLeft aria-hidden className="size-4 shrink-0" /><span className="sr-only">Previous: </span>{previous.title}
        </Link>
      )}
      {next && (
        <Link href={lessonHref(slug, next.id)} className={buttonStyles({ className: "ml-auto max-w-full shrink" })}>
          <span className="sr-only">Next: </span>{next.title}<ArrowRight aria-hidden className="size-4 shrink-0" />
        </Link>
      )}
    </nav>
  );
}
