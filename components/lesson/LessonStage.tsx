import { VideoPlayer } from "@/components/player/VideoPlayer";
import { buttonStyles } from "@/components/site/button-styles";
import type { Lesson } from "@/lib/courses/types";

const FRAME = "-mx-4 aspect-video overflow-hidden bg-board-deep text-chalk sm:mx-0 sm:rounded-xl";

/** The main media area. Reading and quiz lessons have none: their text is the lesson. */
export function LessonStage({ lesson, durationSeconds }: { lesson: Lesson; durationSeconds: number | null }) {
  if (lesson.kind === "video") {
    if (lesson.youtubeId) {
      return (
        <div className={FRAME}>
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${lesson.youtubeId}`}
            title={lesson.title}
            allow="encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            className="size-full"
          />
        </div>
      );
    }
    if (lesson.sources.length > 0) {
      return (
        <VideoPlayer key={lesson.id} title={lesson.title} sources={lesson.sources} poster={lesson.posterUrl} durationSeconds={durationSeconds} className="-mx-4 sm:mx-0 sm:rounded-xl" />
      );
    }
    return <div className={`${FRAME} grid place-items-center p-6 text-center`}>This video isn’t available yet.</div>;
  }

  const file = lesson.files[0];
  if (lesson.kind === "pdf" && file) {
    return (
      <div className="-mx-4 flex flex-col items-start gap-5 bg-board px-6 py-10 text-chalk sm:mx-0 sm:rounded-xl sm:px-11">
        <p className="font-display text-2xl font-semibold">{file.title}</p>
        <a href={file.url} target="_blank" rel="noreferrer" className={buttonStyles({ tone: "marigold" })}>Open PDF</a>
      </div>
    );
  }
  return null;
}
