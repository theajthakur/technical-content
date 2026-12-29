import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CourseOutline } from "@/components/lesson/CourseOutline";
import { FileList } from "@/components/lesson/FileList";
import { LessonPager } from "@/components/lesson/LessonPager";
import { LessonStage } from "@/components/lesson/LessonStage";
import { Container } from "@/components/site/Container";
import { locateLesson } from "@/lib/courses/outline";
import { getCourse, getLesson } from "@/lib/courses/queries";

type Props = { params: Promise<{ courseSlug: string; unitId: string }> };

function decode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Returns null for lessons that are missing, hidden or locked, so their URLs never reach the browser. */
async function load({ params }: Props) {
  const { courseSlug, unitId } = await params;
  const id = decode(unitId);
  const course = await getCourse(courseSlug);
  const position = course && locateLesson(course, id);
  if (!course || !position || position.unit.locked) return null;
  const lesson = await getLesson(courseSlug, id);
  return lesson && { course, position, lesson };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const data = await load(props);
  if (!data) return { title: "Lesson not found" };
  return { title: `${data.lesson.title}, ${data.course.title}`, description: data.lesson.description ?? data.course.description ?? undefined };
}

export default async function LessonPage(props: Props) {
  const data = await load(props);
  if (!data) notFound();
  const { course, position, lesson } = data;
  const { section, unit, previous, next } = position;

  return (
    <Container className="grid items-start gap-8 pb-16 sm:pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)]">
      <article className="flex min-w-0 flex-col gap-6">
        <LessonStage lesson={lesson} durationSeconds={unit.durationSeconds} />
        <header className="first:pt-6">
          <p className="text-ink-soft">{section.title}</p>
          <h1 className="text-balance font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">{lesson.title}</h1>
          {lesson.description && <p className="mt-2 max-w-[65ch] text-lg text-ink-soft">{lesson.description}</p>}
        </header>
        {(lesson.html || lesson.files.length > 0) && (
          <div className="flex flex-wrap gap-x-12 gap-y-8 border-t border-line pt-6">
            {lesson.html && (
              <section className="min-w-0 flex-[3_1_20rem]">
                <h2 className="mb-2.5 text-xl font-semibold">{lesson.kind === "quiz" ? "Questions" : "Notes"}</h2>
                {/* Sanitised in lib/courses/mappers.ts */}
                <div className="prose-lesson" dangerouslySetInnerHTML={{ __html: lesson.html }} />
              </section>
            )}
            {lesson.files.length > 0 && (
              <section className="min-w-0 flex-[2_1_17rem]">
                <h2 className="mb-2.5 text-xl font-semibold">Files</h2>
                <FileList files={lesson.files} />
              </section>
            )}
          </div>
        )}
        <LessonPager slug={course.slug} previous={previous} next={next} />
      </article>
      <CourseOutline course={course} currentUnitId={unit.id} />
    </Container>
  );
}
