import { CategoryFilter } from "@/components/course/CategoryFilter";
import { CourseCard } from "@/components/course/CourseCard";
import { FeaturedCourse } from "@/components/course/FeaturedCourse";
import { Container } from "@/components/site/Container";
import { getCourse, listCategories, listCourses } from "@/lib/courses/queries";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const single = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 80) || undefined;

export default async function LibraryPage({ searchParams }: Props) {
  const params = await searchParams;
  const query = single(params.q);
  const category = single(params.category);
  const browsing = !query && !category;

  const [courses, categories] = await Promise.all([listCourses({ query, category }), listCategories()]);
  const featured = browsing && courses[0] ? await getCourse(courses[0].slug) : null;
  const Heading = featured ? "h2" : "h1";

  return (
    <Container className="flex flex-col gap-10 py-6 sm:py-8 sm:pb-16">
      {featured && <FeaturedCourse course={featured} />}
      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Heading className="font-display text-3xl font-semibold tracking-tight">{query ? `Results for “${query}”` : category ?? "All courses"}</Heading>
          <CategoryFilter categories={categories} active={category} query={query} />
        </div>
        {courses.length > 0 ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,21rem),1fr))] gap-6">
            {courses.map((course) => <li key={course.slug}><CourseCard course={course} /></li>)}
          </ul>
        ) : (
          <p className="py-8">{browsing ? "No courses have been added yet." : "No courses match. Try another word, or choose All."}</p>
        )}
      </section>
    </Container>
  );
}
