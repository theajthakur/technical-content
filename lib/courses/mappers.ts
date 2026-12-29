import sanitizeHtml from "sanitize-html";
import type { Course, CourseUnit, UnitResource, UnitVideo } from "@/lib/generated/prisma/client";
import type { CourseCard, Lesson, LessonFile, UnitKind, VideoSource } from "./types";

const KINDS: Record<string, UnitKind> = {
  video: "video", live: "video",
  pdf: "pdf", ebook: "pdf", download: "pdf",
  quiz: "quiz", assignment: "quiz",
  link: "link",
};

export const toKind = (unitType: string): UnitKind => KINDS[unitType] ?? "text";

function readCover(raw: unknown): string | null {
  const cover = raw && typeof raw === "object" && "cover" in raw ? raw.cover : null;
  return typeof cover === "string" ? cover : null;
}

/** Only http(s) and same-site paths are allowed through to href and src. */
export function safeUrl(url: string | null): string | null {
  if (!url) return null;
  if (/^\/(?![/\\])/.test(url)) return url;
  try {
    return ["https:", "http:"].includes(new URL(url).protocol) ? url : null;
  } catch {
    return null;
  }
}

export function toCourseCard(c: Course): CourseCard {
  return {
    slug: c.courseSlug,
    colorIndex: Number(c.id % BigInt(4)),
    title: c.title,
    category: c.category,
    description: c.description,
    thumbnailUrl: safeUrl(c.thumbnailUrl),
    cover: readCover(c.rawData),
    sections: c.totalSections,
    lessons: c.totalUnits,
    files: c.totalResources,
  };
}

function toSources(unit: CourseUnit & { videos: UnitVideo[] }): VideoSource[] {
  const sources = unit.videos.flatMap((v): VideoSource[] => {
    const url = safeUrl(v.url);
    if (!url) return [];
    const type = v.format === "m3u8" || /\.m3u8($|\?)/.test(url) ? "hls" : "file";
    return [{ url, type, height: v.height, label: v.qualityLabel ?? (v.height ? `${v.height}p` : "Original") }];
  });
  const fallback = safeUrl(unit.videoUrl);
  if (sources.length === 0 && fallback && unit.videoProvider !== "youtube") {
    sources.push({ url: fallback, type: /\.m3u8($|\?)/.test(fallback) ? "hls" : "file", height: null, label: "Original" });
  }
  return sources.sort((a, b) => (b.height ?? 0) - (a.height ?? 0));
}

function toFile(r: UnitResource): LessonFile[] {
  const url = safeUrl(r.url);
  if (!url) return [];
  return [{
    id: String(r.id),
    title: r.title ?? r.fileName ?? "Untitled file",
    url,
    type: r.resourceType,
    sizeBytes: r.fileSizeBytes === null ? null : Number(r.fileSizeBytes),
    downloadable: r.isDownloadable,
  }];
}

const cleanHtml = (html: string | null) =>
  html
    ? sanitizeHtml(html, {
        allowedTags: [...sanitizeHtml.defaults.allowedTags, "img"],
        allowedSchemes: ["http", "https", "mailto"],
      }).trim() || null
    : null;

export function toLesson(unit: CourseUnit & { videos: UnitVideo[]; resources: UnitResource[] }): Lesson {
  const youtubeId = unit.videoProvider === "youtube" && /^[\w-]{6,20}$/.test(unit.externalVideoId ?? "") ? unit.externalVideoId : null;
  return {
    id: unit.externalId,
    title: unit.title,
    kind: toKind(unit.unitType),
    description: unit.description,
    html: cleanHtml(unit.contentHtml),
    posterUrl: safeUrl(unit.thumbnailUrl),
    sources: toSources(unit),
    youtubeId,
    files: unit.resources.flatMap(toFile),
  };
}
