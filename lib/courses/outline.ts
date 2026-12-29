import type { CourseOutline, OutlineSection, OutlineUnit } from "./types";

export const lessonHref = (slug: string, unitId: string) => `/courses/${slug}/${encodeURIComponent(unitId)}`;

export type LessonPosition = {
  section: OutlineSection;
  unit: OutlineUnit;
  previous: OutlineUnit | null;
  next: OutlineUnit | null;
};

export const openUnits = (course: CourseOutline) => course.outline.flatMap((s) => s.units).filter((u) => !u.locked);

export function locateLesson(course: CourseOutline, unitId: string): LessonPosition | null {
  const section = course.outline.find((s) => s.units.some((u) => u.id === unitId));
  const unit = section?.units.find((u) => u.id === unitId);
  if (!section || !unit) return null;
  const open = openUnits(course);
  const at = open.findIndex((u) => u.id === unitId);
  return { section, unit, previous: at > 0 ? open[at - 1] : null, next: at >= 0 ? open[at + 1] ?? null : null };
}
