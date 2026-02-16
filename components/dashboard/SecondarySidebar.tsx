"use client";

import { cn } from "@/lib/utils";
import { Section } from "@/lib/types/content";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BookOpen } from "lucide-react";
import { useState, useEffect } from "react";

interface SecondarySidebarProps {
    sections: Section[];
    activeSectionIndex: number;
    onSelectSection: (index: number) => void;
    className?: string;
    title?: string;
    accentColor?: string;
}

export function SecondarySidebar({
    sections,
    activeSectionIndex,
    onSelectSection,
    className,
    title = "Curriculum",
    accentColor = "text-primary",
}: SecondarySidebarProps) {
    return (
        <div className={cn("flex h-full flex-col border-r bg-background", className)}>
            <div className="p-4 border-b bg-muted/10">
                <h2 className="font-semibold tracking-tight">{title}</h2>
            </div>
            <ScrollArea className="flex-1 overflow-hidden">
                <div className="p-3">
                    <nav className="space-y-1">
                        {sections.map((section, index) => {
                            const isActive = activeSectionIndex === index;
                            return (
                                <Button
                                    key={index}
                                    variant="ghost"
                                    className={cn(
                                        "w-full justify-start text-left font-normal transition-all duration-200",
                                        isActive
                                            ? cn("bg-muted font-medium translate-x-1 shadow-sm border-l-2 border-l-current rounded-l-none", accentColor)
                                            : "hover:bg-muted/50 hover:translate-x-1"
                                    )}
                                    onClick={() => onSelectSection(index)}
                                >
                                    <BookOpen className={cn("mr-2 h-4 w-4 shrink-0 opacity-70", isActive && "opacity-100")} />
                                    <span className="truncate">{section.section}</span>
                                    <span className={cn("ml-auto text-xs text-muted-foreground", isActive && "text-foreground font-semibold")}>
                                        {section.videos.length}
                                    </span>
                                </Button>
                            )
                        })}
                    </nav>
                </div>
            </ScrollArea>
        </div>
    );
}
