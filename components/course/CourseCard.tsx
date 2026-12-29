import Link from "next/link";
import type { CourseCard as Course } from "@/lib/courses/types";
import { plural } from "@/lib/format";
import { CourseCover } from "./CourseCover";

export function CourseCard({ course }: { course: Course }) {
  return (
    <Link
      href={`/courses/${course.slug}`}
      className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface transition-colors hover:border-board"
    >
      <CourseCover course={course} />
      <div className="flex flex-1 flex-col gap-1 px-6 py-5">
        {course.category && <p className="text-sm text-ink-soft">{course.category}</p>}
        <h3 className="font-display text-xl font-semibold leading-tight">{course.title}</h3>
        {course.description && <p className="line-clamp-2 text-ink-soft">{course.description}</p>}
        <p className="mt-auto pt-3 text-sm">
          {plural(course.sections, "section")}, {plural(course.lessons, "lesson")}, {plural(course.files, "file")}
        </p>
      </div>
    </Link>
  );
}
