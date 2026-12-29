import { buttonStyles } from "@/components/site/button-styles";
import type { LessonFile } from "@/lib/courses/types";
import { formatBytes } from "@/lib/format";

export function FileList({ files }: { files: LessonFile[] }) {
  return (
    <ul>
      {files.map((file) => (
        <li key={file.id} className="flex items-center gap-4 border-t border-line py-2.5">
          <div className="min-w-0 flex-1">
            <p className="break-words font-medium">{file.title}</p>
            <p className="text-sm capitalize text-ink-soft">
              {file.type === "pdf" ? "PDF" : file.type}
              {file.sizeBytes !== null && `, ${formatBytes(file.sizeBytes)}`}
            </p>
          </div>
          <a
            href={file.url}
            {...(file.downloadable ? { download: true } : { target: "_blank", rel: "noreferrer" })}
            aria-label={`${file.downloadable ? "Download" : "Open"} ${file.title}`}
            className={buttonStyles()}
          >
            {file.downloadable ? "Download" : "Open"}
          </a>
        </li>
      ))}
    </ul>
  );
}
