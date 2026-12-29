import { notFound, redirect } from "next/navigation";
import { Message } from "@/components/site/Message";
import { lessonHref, openUnits } from "@/lib/courses/outline";
import { getCourse } from "@/lib/courses/queries";

type Props = { params: Promise<{ courseSlug: string }> };

/** A course opens on its first available lesson. */
export default async function CoursePage({ params }: Props) {
  const course = await getCourse((await params).courseSlug);
  if (!course) notFound();
  const first = openUnits(course)[0];
  if (first) redirect(lessonHref(course.slug, first.id));
  return <Message title={course.title}><p>This course has no lessons yet.</p></Message>;
}
