import type { OutlineUnit, UnitKind } from "@/lib/courses/types";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const LABELS: Record<UnitKind, string> = { video: "Video", pdf: "PDF", quiz: "Quiz", text: "Reading", link: "Link" };

export function UnitMeta({ unit, className }: { unit: OutlineUnit; className?: string }) {
  const showTime = unit.kind === "video" && unit.durationSeconds;
  return <span className={cn("shrink-0 text-sm tabular-nums", className)}>{showTime ? formatTime(unit.durationSeconds!) : LABELS[unit.kind]}</span>;
}
