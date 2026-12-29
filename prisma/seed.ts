import "dotenv/config";
import { mkdirSync, writeFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { COURSES } from "./mock/courses";
import { MEDIA, type MockVideo } from "./mock/media";
import { buildPdf } from "./mock/pdf";

const PDFS = {
  "worksheet.pdf": buildPdf(["Practice sheet (sample)", "1. A does a job in 12 days, B in 6. How long together?", "2. A price rises 20% and falls 20%. Net change?", "3. How many checks does binary search need for 1,000 items?"]),
  "summary.pdf": buildPdf(["Lesson summary (sample)", "Turn days into daily rates.", "Add the rates.", "Flip the total back into days."]),
};

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function main() {
  const connectionString = process.env.SITE_DATABASE_URL;
  if (!connectionString) throw new Error("SITE_DATABASE_URL is not set.");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

  mkdirSync("public/mock", { recursive: true });
  for (const [name, bytes] of Object.entries(PDFS)) writeFileSync(`public/mock/${name}`, bytes);

  try {
    await prisma.$transaction(async (tx) => {
      // Only rows this script made are replaced, so real courses survive a re-seed.
      await tx.course.deleteMany({ where: { rawData: { path: ["mock"], equals: true } } });

      for (const course of COURSES) {
        const { id: courseId } = await tx.course.create({
          data: {
            courseSlug: course.slug,
            title: course.title,
            description: course.description,
            category: course.category,
            productType: "course",
            rawData: { mock: true, cover: course.cover },
          },
        });
        const totals = { units: 0, videos: 0, resources: 0 };

        for (const [s, section] of course.sections.entries()) {
          const { id: sectionId } = await tx.courseSection.create({
            data: { courseId, externalId: slugify(section.title), title: section.title, position: s, isLocked: section.locked ?? false },
          });

          for (const unit of section.units) {
            const media: MockVideo | null = unit.media ? MEDIA[unit.media] : null;
            const files = unit.files ?? [];
            await tx.courseUnit.create({
              data: {
                courseId,
                sectionId,
                externalId: `${slugify(section.title)}-${slugify(unit.title)}`,
                title: unit.title,
                unitType: unit.type,
                description: unit.description,
                position: totals.units,
                durationSeconds: media?.durationSeconds,
                videoProvider: media ? (media.sources[0].format === "m3u8" ? "hls" : "native") : null,
                videoUrl: media?.sources[0].url,
                contentHtml: unit.html,
                isFreePreview: unit.free ?? false,
                videos: {
                  create: (media?.sources ?? []).map((v, i) => ({
                    qualityLabel: v.label,
                    width: v.width,
                    height: v.height,
                    url: v.url,
                    format: v.format,
                    contentType: v.contentType,
                    fileSizeBytes: v.bytes ? BigInt(v.bytes) : null,
                    isPrimary: i === 0,
                  })),
                },
                resources: {
                  create: files.map((f) => ({
                    resourceType: f.type,
                    title: f.title,
                    url: `/mock/${f.file}`,
                    fileName: f.file,
                    mimeType: "application/pdf",
                    fileSizeBytes: BigInt(PDFS[f.file].length),
                    isDownloadable: true,
                  })),
                },
              },
            });
            totals.units += 1;
            totals.videos += media?.sources.length ?? 0;
            totals.resources += files.length;
          }
        }
        await tx.course.update({
          where: { id: courseId },
          data: { totalSections: course.sections.length, totalUnits: totals.units, totalVideos: totals.videos, totalResources: totals.resources },
        });
      }
    }, { timeout: 30_000 });
    console.log(`Seeded ${COURSES.length} mock courses.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
