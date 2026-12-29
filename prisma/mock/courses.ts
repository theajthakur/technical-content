import type { MediaKey } from "./media";

export type MockUnit = {
  title: string;
  type: "video" | "pdf" | "quiz" | "text";
  media?: MediaKey;
  free?: boolean;
  description?: string;
  html?: string;
  files?: { title: string; file: "worksheet.pdf" | "summary.pdf"; type: "pdf" | "slide" }[];
};
export type MockSection = { title: string; locked?: boolean; units: MockUnit[] };
export type MockCourse = {
  slug: string;
  title: string;
  category: string;
  description: string;
  cover: string;
  sections: MockSection[];
};

const SHEET = [{ title: "Practice sheet", file: "worksheet.pdf" as const, type: "pdf" as const }];
const NOTES = [
  { title: "Lesson summary", file: "summary.pdf" as const, type: "slide" as const },
  { title: "Practice sheet", file: "worksheet.pdf" as const, type: "pdf" as const },
];

const video = (title: string, media: MediaKey, extra: Partial<MockUnit> = {}): MockUnit => ({ title, type: "video", media, ...extra });
const pdf = (title: string): MockUnit => ({ title, type: "pdf", files: SHEET });
const quiz = (title: string, questions: string[]): MockUnit => ({
  title,
  type: "quiz",
  html: `<ol>${questions.map((q) => `<li>${q}</li>`).join("")}</ol>`,
});

export const COURSES: MockCourse[] = [
  {
    slug: "aptitude-basics",
    title: "Aptitude Basics",
    category: "Aptitude",
    description: "Percentages, rates and probability, worked through one step at a time.",
    cover: "A 1/12 + B 1/6\n  = 1/4 a day",
    sections: [
      {
        title: "Time and work",
        units: [
          video("Two people, one job", "bunnyStream", {
            free: true,
            description: "Turn days into daily rates, add them, then flip the answer back into days.",
            html: "<p>Days don’t add up, but daily rates do. If A finishes a job in 12 days, A does 1/12 of it each day. If B needs 6 days, B does 1/6.</p><p>Together they do 1/12 + 2/12 = 3/12, which is a quarter of the job each day. Flip it and the job takes <strong>4 days</strong>.</p><h3>Quick check</h3><p>The shared time must be shorter than the faster person’s time. Here 4 is less than 6.</p>",
            files: NOTES,
          }),
          video("Rates, not days", "sintelClip"),
          video("When someone leaves early", "sintelTrailer", { files: SHEET }),
          pdf("Practice sheet"),
          quiz("Section quiz", ["A pump fills a tank in 3 hours and another in 6. How long do both take together?", "A and B finish a job in 4 days. A alone needs 12. How long does B need alone?"]),
        ],
      },
      {
        title: "Percentages and ratios",
        units: [
          video("What a percent is", "bunnyClip", { free: true }),
          video("Successive change", "sintelTrailer", { html: "<p>Two changes multiply; they don’t add. Up 10% and then down 10% leaves 1.1 × 0.9 = 0.99 of the original, a 1% loss.</p>" }),
          quiz("Section quiz", ["A price rises 20%, then falls 20%. What is the net change?"]),
        ],
      },
      { title: "Probability", units: [video("Counting outcomes", "sintelClip"), video("Cards and dice", "bunnyClip")] },
      { title: "Mock tests", locked: true, units: [video("How to pace a test", "sintelTrailer", { free: true }), quiz("Mock test 1", ["Sample question"]), quiz("Mock test 2", ["Sample question"])] },
    ],
  },
  {
    slug: "data-structures-and-algorithms",
    title: "Data Structures and Algorithms",
    category: "Programming",
    description: "Arrays, trees and graphs, with the reasoning behind each pattern.",
    cover: "while lo <= hi:\n  mid = (lo+hi)//2",
    sections: [
      {
        title: "Searching",
        units: [
          video("Binary search", "bunnyStream", {
            free: true,
            html: "<p>Binary search halves a sorted range at every step, so a million items take about 20 checks.</p><pre><code>while lo &lt;= hi:\n    mid = (lo + hi) // 2\n    if a[mid] == target: return mid\n    if a[mid] &lt; target: lo = mid + 1\n    else: hi = mid - 1</code></pre>",
            files: NOTES,
          }),
          video("First and last position", "sintelClip"),
          pdf("Practice sheet"),
        ],
      },
      { title: "Two pointers", units: [video("Pair with a given sum", "bunnyClip"), video("Remove duplicates", "sintelTrailer")] },
      { title: "Trees", units: [video("Walking a tree", "sintelTrailer"), video("Height and balance", "bunnyClip"), quiz("Section quiz", ["Which traversal of a binary search tree gives sorted order?"])] },
    ],
  },
  {
    slug: "java-fundamentals",
    title: "Java Fundamentals",
    category: "Programming",
    description: "Types, loops, methods and classes for people new to Java.",
    cover: "int[] a = {2, 7};\nint n = a.length;",
    sections: [
      { title: "First programs", units: [video("Variables and types", "sintelTrailer", { free: true }), video("Loops", "bunnyClip"), pdf("Practice sheet")] },
      { title: "Classes", units: [video("Fields and methods", "sintelClip"), video("Constructors", "bunnyClip")] },
    ],
  },
  {
    slug: "full-stack-web-development",
    title: "Full Stack Web Development",
    category: "Web",
    description: "From a plain HTML page to a deployed app with a database.",
    cover: "<button>\n  Save\n</button>",
    sections: [
      { title: "HTML and CSS", units: [video("Structure of a page", "bunnyStream", { free: true }), video("Flexbox and grid", "sintelTrailer", { files: NOTES })] },
      { title: "Servers", units: [video("Requests and responses", "sintelClip"), { title: "HTTP status codes", type: "text", html: "<p>Codes in the 200s mean success, the 300s redirect, the 400s are the caller’s mistake and the 500s are the server’s.</p><ul><li><strong>200</strong> OK</li><li><strong>404</strong> Not found</li><li><strong>503</strong> Unavailable</li></ul>" }] },
    ],
  },
  {
    slug: "sql-and-databases",
    title: "SQL and Databases",
    category: "Core CS",
    description: "Write clear queries and understand why some are slow.",
    cover: "SELECT title\nFROM courses;",
    sections: [
      { title: "Queries", units: [video("Select and filter", "sintelTrailer", { free: true }), video("Joins", "bunnyClip", { files: SHEET })] },
      { title: "Indexes", units: [video("Why queries get slow", "sintelClip"), quiz("Section quiz", ["Which columns would you index for a search by category?"])] },
    ],
  },
  {
    slug: "operating-systems",
    title: "Operating Systems",
    category: "Core CS",
    description: "Processes, scheduling and memory, explained with small diagrams.",
    cover: "P1 | P2 | P1 | P3\n0    4    8    12",
    sections: [
      { title: "Processes", units: [video("Process or thread", "bunnyClip", { free: true }), video("Round robin scheduling", "sintelTrailer")] },
      { title: "Memory", units: [video("Paging", "sintelClip"), pdf("Practice sheet")] },
    ],
  },
];
