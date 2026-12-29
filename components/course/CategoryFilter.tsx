import Link from "next/link";
import { buttonStyles } from "@/components/site/button-styles";

type Props = { categories: string[]; active?: string; query?: string };

export function CategoryFilter({ categories, active, query }: Props) {
  const href = (category?: string) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (category) params.set("category", category);
    return params.size ? `/?${params}` : "/";
  };
  return (
    <nav aria-label="Filter by category" className="flex flex-wrap gap-2">
      {[undefined, ...categories].map((category) => {
        const on = category === active;
        return (
          <Link key={category ?? "all"} href={href(category)} scroll={false} aria-current={on ? "page" : undefined} className={buttonStyles({ tone: on ? "selected" : "outline" })}>
            {category ?? "All"}
          </Link>
        );
      })}
    </nav>
  );
}
