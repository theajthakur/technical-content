import "server-only";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { toCourseCard, toKind, toLesson } from "./mappers";
import type { CourseCard, CourseOutline, Lesson, OutlineSection, OutlineUnit } from "./types";

export async function listCourses(filter: { category?: string; query?: string } = {}): Promise<CourseCard[]> {
  const contains = filter.query ? { contains: filter.query, mode: "insensitive" as const } : undefined;
  const rows = await getDb().course.findMany({
    where: {
      isActive: true,
      category: filter.category,
      ...(contains && { OR: [{ title: contains }, { description: contains }, { category: contains }] }),
    },
    orderBy: { id: "asc" },
  });
  return rows.map(toCourseCard);
}

export async function listCategories(): Promise<string[]> {
  const rows = await getDb().course.findMany({
    where: { isActive: true, category: { not: null } },
    distinct: ["category"],
    select: { category: true },
    orderBy: { category: "asc" },
  });
  return rows.flatMap((r) => r.category ?? []);
}

/** Cached per request, so the page and its metadata share one query. */
export const getCourse = cache(async (slug: string): Promise<CourseOutline | null> => {
  const course = await getDb().course.findFirst({
    where: { courseSlug: slug, isActive: true },
    include: {
      sections: { where: { isVisible: true }, orderBy: { position: "asc" } },
      units: {
        orderBy: { position: "asc" },
        select: { externalId: true, sectionId: true, title: true, unitType: true, durationSeconds: true, isFreePreview: true },
      },
    },
  });
  if (!course) return null;

  const unitsIn = (sectionId: bigint | null, locked: boolean): OutlineUnit[] =>
    course.units
      .filter((u) => u.sectionId === sectionId)
      .map((u) => ({
        id: u.externalId,
        title: u.title,
        kind: toKind(u.unitType),
        durationSeconds: u.durationSeconds,
        freePreview: u.isFreePreview,
        locked: locked && !u.isFreePreview,
      }));

  const outline: OutlineSection[] = course.sections.map((s) => ({
    id: String(s.id),
    title: s.title,
    locked: s.isLocked,
    units: unitsIn(s.id, s.isLocked),
  }));
  const loose = unitsIn(null, false);
  if (loose.length > 0) outline.unshift({ id: "general", title: "General", locked: false, units: loose });

  return { ...toCourseCard(course), outline };
});

/** Callers check the outline first: a lesson missing or locked there must not be loaded. */
export const getLesson = cache(async (slug: string, unitId: string): Promise<Lesson | null> => {
  const unit = await getDb().courseUnit.findFirst({
    where: { externalId: unitId, course: { courseSlug: slug, isActive: true } },
    include: { videos: true, resources: { orderBy: { id: "asc" } } },
  });
  return unit && toLesson(unit);
});
