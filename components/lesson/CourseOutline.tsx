import { ChevronDown, Lock } from "lucide-react";
import Link from "next/link";
import { lessonHref } from "@/lib/courses/outline";
import type { CourseOutline as Course, OutlineUnit } from "@/lib/courses/types";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { UnitIcon } from "./UnitIcon";
import { UnitMeta } from "./UnitMeta";

const ROW = "flex min-h-12 items-center gap-3 rounded-lg px-3 py-2";

function UnitRow({ slug, unit, current }: { slug: string; unit: OutlineUnit; current: boolean }) {
  if (unit.locked) {
    return (
      <div className={cn(ROW, "text-ink-soft")}>
        <Lock aria-hidden className="size-4.5 shrink-0" />
        <span className="min-w-0 flex-1">{unit.title}</span>
        <span className="text-sm">Locked</span>
      </div>
    );
  }
  return (
    <Link href={lessonHref(slug, unit.id)} aria-current={current ? "page" : undefined} className={cn(ROW, current ? "bg-marigold-soft font-semibold" : "hover:bg-ground")}>
      <UnitIcon kind={unit.kind} className="text-board" />
      <span className="min-w-0 flex-1">{unit.title}</span>
      {unit.freePreview && <span className="shrink-0 rounded bg-mint px-2 py-0.5 text-[13px] font-medium text-board">Preview</span>}
      <UnitMeta unit={unit} />
    </Link>
  );
}

/** Uses native <details>, so sections open and close without client JavaScript. */
export function CourseOutline({ course, currentUnitId }: { course: Course; currentUnitId: string }) {
  return (
    <nav aria-label="Course outline" className="overflow-hidden rounded-xl border border-line bg-surface lg:sticky lg:top-6 lg:max-h-[calc(100svh-3rem)] lg:overflow-y-auto">
      <div className="px-6 py-5">
        <h2 className="font-display text-2xl font-semibold leading-tight">{course.title}</h2>
        <p className="mt-1 text-ink-soft">{plural(course.sections, "section")}, {plural(course.lessons, "lesson")}</p>
      </div>
      {course.outline.map((section) => (
        <details key={section.id} open={section.units.some((u) => u.id === currentUnitId)} className="group border-t border-line">
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-6 py-3 -outline-offset-2 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1 font-semibold">{section.title}</span>
            <span className="text-sm text-ink-soft">{section.locked ? "Locked" : section.units.length}</span>
            <ChevronDown aria-hidden className="size-4.5 text-ink-soft transition-transform group-open:rotate-180" />
          </summary>
          <ul className="px-3 pb-3">
            {section.units.map((unit) => (
              <li key={unit.id}><UnitRow slug={course.slug} unit={unit} current={unit.id === currentUnitId} /></li>
            ))}
          </ul>
        </details>
      ))}
    </nav>
  );
}
