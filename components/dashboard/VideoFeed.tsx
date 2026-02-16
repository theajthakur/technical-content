"use client";

import { VideoContent } from "@/lib/types/content";
import { VideoCard } from "@/components/landing/VideoCard";
import { motion } from "framer-motion";

interface VideoFeedProps {
    videos: VideoContent[];
    title: string;
}

export function VideoFeed({ videos, title }: VideoFeedProps) {
    return (
        <div className="space-y-6 p-6">
            <div className="flex flex-col gap-2">
                <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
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
                        <VideoCard video={video} />
                    </motion.div>
                ))}
            </motion.div>
        </div>
    );
}
