"use client";

import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion";
import { Section } from "@/lib/types/content";
import { VideoCard } from "./VideoCard";

interface VideoAccordionProps {
    sections: Section[];
}

export function VideoAccordion({ sections }: VideoAccordionProps) {
    return (
        <Accordion type="multiple" className="w-full space-y-4">
            {sections.map((section, index) => (
                <AccordionItem
                    key={index}
                    value={`item-${index}`}
                    id={`item-${index}`}
                    className="rounded-lg border bg-card px-4"
                >
                    <AccordionTrigger className="text-lg font-medium hover:no-underline">
                        <span className="text-left">{section.section}</span>
                        <span className="ml-4 mr-2 text-xs text-muted-foreground font-normal">
                            {section.videos.length} Videos
                        </span>
                    </AccordionTrigger>
                    <AccordionContent className="pt-4 pb-4">
                        {section.videos.map((video, vIndex) => (
                            <VideoCard key={vIndex} video={video} />
                        ))}
                    </AccordionContent>
                </AccordionItem>
            ))}
        </Accordion>
    );
}
