"use client";

import { cn } from "@/lib/utils";
import { Section } from "@/lib/types/content";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BookOpen } from "lucide-react";

interface SidebarProps {
    sections: Section[];
    className?: string;
}

export function Sidebar({ sections, className }: SidebarProps) {
    return (
        <div className={cn("pb-12", className)}>
            <div className="space-y-4 py-4">
                <div className="px-3 py-2">
                    <h2 className="mb-2 px-4 text-lg font-semibold tracking-tight">
                        Course Content
                    </h2>
                    <ScrollArea className="h-[calc(100vh-10rem)] px-1">
                        <div className="space-y-1 p-2">
                            <nav className="grid gap-1">
                                {sections.map((section, index) => (
                                    <Button
                                        key={index}
                                        variant="ghost"
                                        className="justify-start truncate text-left font-normal"
                                        onClick={() => {
                                            // Attempt smooth scroll to section
                                            const element = document.getElementById(`item-${index}`);
                                            if (element) {
                                                element.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                            }
                                        }}
                                    >
                                        <BookOpen className="mr-2 h-4 w-4" />
                                        <span className="truncate">{section.section}</span>
                                    </Button>
                                ))}
                            </nav>
                        </div>
                    </ScrollArea>
                </div>
            </div>
        </div>
    );
}
