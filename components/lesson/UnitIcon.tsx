import { AlignLeft, FileText, Link2, ListChecks, Play, type LucideIcon } from "lucide-react";
import type { UnitKind } from "@/lib/courses/types";
import { cn } from "@/lib/utils";

const ICONS: Record<UnitKind, LucideIcon> = { video: Play, pdf: FileText, quiz: ListChecks, text: AlignLeft, link: Link2 };

export function UnitIcon({ kind, className }: { kind: UnitKind; className?: string }) {
  const Icon = ICONS[kind];
  return <Icon aria-hidden className={cn("size-4.5 shrink-0", className)} />;
}
