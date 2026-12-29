import type { CourseCard } from "@/lib/courses/types";
import { cn } from "@/lib/utils";

/** Four steps, so neighbours never match in a two or three column grid. */
const TONES = ["bg-board text-chalk", "bg-marigold text-ink", "bg-mint text-board", "bg-marigold text-ink"];

export function CourseCover({ course }: { course: CourseCard }) {
  if (course.thumbnailUrl) {
    // Thumbnails can come from any host, which next/image would need listed up front.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={course.thumbnailUrl} alt="" loading="lazy" className="h-33 w-full object-cover" />;
  }
  return (
    <div aria-hidden className={cn("flex h-33 items-center overflow-hidden whitespace-pre px-6 font-mono text-lg leading-normal", TONES[course.colorIndex % TONES.length])}>
      {course.cover ?? course.category ?? course.title}
    </div>
  );
}
