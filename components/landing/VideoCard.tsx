"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PlayCircle } from "lucide-react";
import { VideoContent } from "@/lib/types/content";
import { VideoPlayerModal } from "./VideoPlayerModal";
import { Button } from "@/components/ui/button";

import { cn } from "@/lib/utils";

interface VideoCardProps {
    video: VideoContent;
    accentColor?: string;
}

export function VideoCard({ video, accentColor }: VideoCardProps) {
    // Sort videos by resolution (height) descending to prioritize higher quality
    const sortedResolutions = [...video.videos].sort((a, b) => b.height - a.height);

    return (
        <Card className="group h-full overflow-hidden border-none shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-xl bg-card">
            <div className={cn("h-1 w-full", accentColor?.replace('text-', 'bg-') || "bg-primary")}></div>
            <CardContent className="flex flex-col gap-6 p-5">
                <div className="flex items-start gap-4">
                    <div className={cn(
                        "mt-1 rounded-full p-3 transition-colors group-hover:bg-accent",
                        "bg-secondary/50",
                        accentColor
                    )}>
                        <PlayCircle className="h-6 w-6" />
                    </div>
                    <div className="space-y-2">
                        <h3 className="font-bold leading-tight tracking-tight text-lg group-hover:text-foreground/90">
                            {video.title}
                        </h3>
                        <div className="flex items-center gap-2">
                            {/* Optional: Add tags or duration here if available */}
                            <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                                {sortedResolutions.length} Qualities
                            </span>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-auto">
                    {sortedResolutions.map((res, index) => (
                        <VideoPlayerModal
                            key={index}
                            videoUrl={res.url}
                            title={`${video.title} (${res.height}p)`}
                            triggerLabel={
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className={cn(
                                        "h-8 text-xs w-full transition-all hover:bg-transparent border-input",
                                        "hover:border-current hover:text-current",
                                        // Only apply color on hover to keep it clean, or always if desired
                                        `hover:${accentColor}`
                                    )}
                                >
                                    {res.height}p
                                </Button>
                            }
                        />
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}