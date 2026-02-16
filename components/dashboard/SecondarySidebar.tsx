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
}

export function SecondarySidebar({
    sections,
    activeSectionIndex,
    onSelectSection,
    className,
    title = "Curriculum",
}: SecondarySidebarProps) {
    return (
        <div className={cn("flex h-full flex-col border-r bg-background", className)}>
            <div className="p-4 border-b">
                <h2 className="font-semibold tracking-tight">{title}</h2>
            </div>
            <ScrollArea className="flex-1">
                <div className="p-3">
                    <nav className="space-y-1">
                        {sections.map((section, index) => (
                            <Button
                                key={index}
                                variant={activeSectionIndex === index ? "secondary" : "ghost"}
                                className={cn(
                                    "w-full justify-start text-left font-normal",
                                    activeSectionIndex === index && "bg-secondary font-medium"
                                )}
                                onClick={() => onSelectSection(index)}
                            >
                                <BookOpen className="mr-2 h-4 w-4 shrink-0" />
                                <span className="truncate">{section.section}</span>
                                <span className="ml-auto text-xs text-muted-foreground">
                                    {section.videos.length}
                                </span>
                            </Button>
                        ))}
                    </nav>
                </div>
            </ScrollArea>
        </div>
    );
}
