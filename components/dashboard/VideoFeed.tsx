"use client";

import { VideoContent } from "@/lib/types/content";
import { VideoCard } from "@/components/landing/VideoCard";
import { motion } from "framer-motion";

interface VideoFeedProps {
    videos: VideoContent[];
    title: string;
    accentColor?: string;
}

export function VideoFeed({ videos, title, accentColor }: VideoFeedProps) {
    return (
        <div className="space-y-6 p-6">
            <div className="flex flex-col gap-2">
                <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
                <div className={`h-1 w-20 rounded-full ${accentColor?.replace('text-', 'bg-') || 'bg-primary'}/20`}></div>
                <p className="text-muted-foreground">
                    {videos.length} video{videos.length !== 1 && "s"} available in this section.
                </p>
            </div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="grid gap-6 md:grid-cols-2 xl:grid-cols-3"
            >
                {videos.map((video, index) => (
                    <motion.div
                        key={`${title}-${index}`} // key changes when section changes to trigger anim
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.05 }}
                    >
                        <VideoCard video={video} accentColor={accentColor} />
                    </motion.div>
                ))}
            </motion.div>
        </div>
    );
}
