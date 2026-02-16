"use client";

import { useState } from "react";
import { Section } from "@/lib/types/content";
import { PrimarySidebar, PrimarySidebarMobile } from "./PrimarySidebar";
import { SecondarySidebar } from "./SecondarySidebar";
import { VideoFeed } from "./VideoFeed";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DashboardShellProps {
    sections: Section[];
    title: string;
}

const themeColors: Record<string, string> = {
    "Web Development": "text-blue-500 bg-blue-500/10 border-blue-500/20",
    "Data Structures & Algorithms": "text-green-500 bg-green-500/10 border-green-500/20",
    "Q&A Library": "text-purple-500 bg-purple-500/10 border-purple-500/20",
};

const accentColors: Record<string, string> = {
    "Web Development": "text-blue-600 dark:text-blue-400",
    "Data Structures & Algorithms": "text-green-600 dark:text-green-400",
    "Q&A Library": "text-purple-600 dark:text-purple-400",
};


export function DashboardShell({ sections, title }: DashboardShellProps) {
    const [activeSectionIndex, setActiveSectionIndex] = useState(0);

    const activeSection = sections[activeSectionIndex] || { section: "Unknown", videos: [] };

    return (
        <div className="flex min-h-screen bg-background text-foreground">
            {/* Primary Sidebar (Pathways) - Desktop */}
            <PrimarySidebar />

            {/* Main Content Wrapper */}
            <div className="flex flex-1 flex-col md:pl-16">
                {/* Mobile Header */}
                <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/60 md:hidden">
                    <div className="flex items-center gap-3">
                        <Sheet>
                            <SheetTrigger asChild>
                                <Button variant="ghost" size="icon" className="-ml-2">
                                    <Menu className="h-5 w-5" />
                                    <span className="sr-only">Toggle Menu</span>
                                </Button>
                            </SheetTrigger>
                            <SheetContent side="left" className="p-0 w-[85vw] sm:w-[350px] flex">
                                {/* Mobile Primary Sidebar */}
                                <div className="w-full sm:w-16 flex-none border-r bg-muted/20 flex flex-col items-center py-4 gap-4">
                                    <PrimarySidebarMobile />
                                </div>

                                {/* Mobile Secondary Sidebar */}
                                <div className="flex-1 overflow-hidden">
                                    <SecondarySidebar
                                        sections={sections}
                                        activeSectionIndex={activeSectionIndex}
                                        onSelectSection={(index) => {
                                            setActiveSectionIndex(index);
                                            // Optional: Close sheet on selection if we had access to setOpen
                                        }}
                                        title={title}
                                    />
                                </div>
                            </SheetContent>
                        </Sheet>
                        <h1 className="text-lg font-semibold truncate">{activeSection.section}</h1>
                    </div>
                </header>

                <div className="flex flex-1 overflow-hidden">
                    {/* Secondary Sidebar (Sections) - Desktop */}
                    <aside className="hidden w-64 border-r md:block shrink-0 overflow-hidden h-[calc(100vh)] sticky top-0">
                        <SecondarySidebar
                            sections={sections}
                            activeSectionIndex={activeSectionIndex}
                            onSelectSection={setActiveSectionIndex}
                            title={title}
                            accentColor={accentColors[title] || "text-primary"}
                        />
                    </aside>

                    {/* Main Video Feed */}
                    <main className="flex-1 overflow-y-auto h-[calc(100vh-4rem)] md:h-screen bg-slate-50/50 dark:bg-black">
                        <VideoFeed
                            videos={activeSection.videos}
                            title={activeSection.section}
                            accentColor={accentColors[title] || "text-primary"}
                        />
                    </main>
                </div>
            </div>
        </div>
    );
}
