import Link from "next/link";
import { UnitIcon } from "@/components/lesson/UnitIcon";
import { UnitMeta } from "@/components/lesson/UnitMeta";
import { buttonStyles } from "@/components/site/button-styles";
import { lessonHref, openUnits } from "@/lib/courses/outline";
import type { CourseOutline } from "@/lib/courses/types";

export function FeaturedCourse({ course }: { course: CourseOutline }) {
  const first = openUnits(course)[0];
  const section = course.outline.find((s) => s.units.some((u) => u.id === first?.id));
  if (!first || !section) return null;

  return (
    <section aria-label="Featured course" className="grid overflow-hidden rounded-2xl bg-board text-chalk lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
      <div className="flex flex-col items-start justify-center gap-4 px-6 py-9 sm:px-11 sm:py-11">
        <h1 className="max-w-[14em] text-balance font-display text-4xl font-semibold leading-[1.06] tracking-tight sm:text-5xl">
          Start with {course.title}
        </h1>
        {course.description && <p className="max-w-[34em] text-lg text-chalk-soft">{course.description}</p>}
        <Link href={lessonHref(course.slug, first.id)} className={buttonStyles({ tone: "marigold", className: "mt-3 min-h-12 px-6" })}>
          Open first lesson
        </Link>
      </div>
      <div className="bg-board-deep px-6 py-7 sm:px-9">
        <h2 className="pb-3 font-semibold">{section.title}</h2>
        <ol>
          {section.units.slice(0, 5).map((unit) => (
            <li key={unit.id} className="border-t border-board-line">
              <Link href={lessonHref(course.slug, unit.id)} className="flex min-h-11 items-center gap-3.5 py-2 hover:text-marigold">
                <UnitIcon kind={unit.kind} className="text-chalk-soft" />
                <span className="min-w-0 flex-1">{unit.title}</span>
                <UnitMeta unit={unit} className="text-chalk-soft" />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
