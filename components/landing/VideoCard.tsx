"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PlayCircle } from "lucide-react";
import { VideoContent } from "@/lib/types/content";
import { VideoPlayerModal } from "./VideoPlayerModal";
import { Button } from "@/components/ui/button";

interface VideoCardProps {
    video: VideoContent;
}

export function VideoCard({ video }: VideoCardProps) {
    // Sort videos by resolution (height) descending to prioritize higher quality
    const sortedResolutions = [...video.videos].sort((a, b) => b.height - a.height);

    return (
        <Card className="mb-4 overflow-hidden border-l-4 border-l-primary/50 shadow-sm transition-all hover:shadow-md">
            <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3 sm:items-center">
                    <div className="mt-1 rounded-full bg-primary/10 p-2 text-primary sm:mt-0">
                        <PlayCircle className="h-6 w-6" />
                    </div>
                    <div className="space-y-1">
                        <h3 className="font-semibold leading-none tracking-tight">
                            {video.title}
                        </h3>
                        <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="font-normal text-xs">
                                {sortedResolutions.length} Qualitie(s)
                            </Badge>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {sortedResolutions.map((res, index) => (
                        <VideoPlayerModal
                            key={index}
                            videoUrl={res.url}
                            title={`${video.title} (${res.height}p)`}
                            triggerLabel={
                                <Button variant="outline" size="sm" className="h-8 text-xs">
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
