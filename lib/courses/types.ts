/** Plain, serialisable shapes the UI uses. Database rows never leave lib/courses. */
export type UnitKind = "video" | "pdf" | "quiz" | "text" | "link";

export type CourseCard = {
  slug: string;
  /** Stable number per course, used to pick its cover colour. */
  colorIndex: number;
  title: string;
  category: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  cover: string | null;
  sections: number;
  lessons: number;
  files: number;
};

export type OutlineUnit = {
  id: string;
  title: string;
  kind: UnitKind;
  durationSeconds: number | null;
  freePreview: boolean;
  locked: boolean;
};

export type OutlineSection = { id: string; title: string; locked: boolean; units: OutlineUnit[] };

export type CourseOutline = CourseCard & { outline: OutlineSection[] };

export type VideoSource = { url: string; label: string; height: number | null; type: "hls" | "file" };

export type LessonFile = { id: string; title: string; url: string; type: string; sizeBytes: number | null; downloadable: boolean };

export type Lesson = {
  id: string;
  title: string;
  kind: UnitKind;
  description: string | null;
  html: string | null;
  posterUrl: string | null;
  sources: VideoSource[];
  youtubeId: string | null;
  files: LessonFile[];
};
