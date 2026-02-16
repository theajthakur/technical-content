"use client";

import { Section } from "@/lib/types/content";
import { Sidebar } from "./Sidebar";
import { VideoAccordion } from "./VideoAccordion";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PathwayLayoutProps {
    sections: Section[];
    title: string;
}

export function PathwayLayout({ sections, title }: PathwayLayoutProps) {
    return (
        <div className="min-h-screen bg-background text-foreground">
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
                        <SheetContent side="left" className="w-[80vw] sm:w-[350px] p-0">
                            <Sidebar sections={sections} className="h-full px-4" />
                        </SheetContent>
                    </Sheet>
                    <h1 className="text-lg font-semibold">{title}</h1>
                </div>
            </header>

            <div className="container mx-auto flex items-start gap-8 p-4 py-8 md:px-8">
                {/* Desktop Sidebar */}
                <aside className="hidden h-[calc(100vh-4rem)] w-64 shrink-0 sticky top-8  md:block border-r pr-4">
                    <Sidebar sections={sections} />
                </aside>

                {/* Main Content */}
                <main className="flex-1 min-w-0">
                    <div className="mb-8 hidden md:block">
                        <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
                        <p className="mt-2 text-muted-foreground">
                            Explore the curriculum and watch high-quality video lessons.
                        </p>
                    </div>
                    <VideoAccordion sections={sections} />
                </main>
            </div>
        </div>
    );
}
