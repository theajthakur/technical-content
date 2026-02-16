"use client";

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Play } from "lucide-react";
import { useState } from "react";

interface VideoPlayerModalProps {
    videoUrl: string;
    title: string;
    triggerLabel?: React.ReactNode;
}

export function VideoPlayerModal({
    videoUrl,
    title,
    triggerLabel,
}: VideoPlayerModalProps) {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                {triggerLabel || (
                    <button className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-primary-foreground hover:bg-primary/90">
                        <Play className="h-4 w-4" />
                        Play Video
                    </button>
                )}
            </DialogTrigger>
            <DialogContent className="w-full max-w-5xl border-none bg-black/90 p-0 text-white shadow-none sm:max-w-[calc(100vh*1.77)] max-h-[90vh] overflow-hidden flex flex-col items-center justify-center">
                <DialogHeader className="absolute top-0 left-0 bg-gradient-to-b from-black/80 to-transparent w-full z-10 p-4">
                    <DialogTitle className="text-sm md:text-lg text-white/90">{title}</DialogTitle>
                </DialogHeader>
                <div className="relative aspect-video w-full h-full max-h-[90vh]">
                    <iframe
                        src={videoUrl}
                        className="absolute inset-0 h-full w-full"
                        frameBorder="0"
                        allowFullScreen
                        title={title}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
}
