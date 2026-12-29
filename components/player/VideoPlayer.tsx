"use client";

import { LoaderCircle, Play } from "lucide-react";
import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import type { VideoSource } from "@/lib/courses/types";
import { cn } from "@/lib/utils";
import { PlayerControls } from "./PlayerControls";
import { useFullscreen } from "./use-fullscreen";
import { useIdleControls } from "./use-idle-controls";
import { useVideoSource } from "./use-video-source";

type Props = { title: string; sources: VideoSource[]; poster?: string | null; durationSeconds?: number | null; className?: string };

const DOUBLE_TAP_MS = 300;

export function VideoPlayer({ title, sources, poster, durationSeconds, className }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastTap = useRef(0);
  const lastPointer = useRef("mouse");

  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(durationSeconds ?? 0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);

  const { options, quality, selectQuality, failed, retry } = useVideoSource(videoRef, sources);
  const { isFullscreen, toggleFullscreen } = useFullscreen(frameRef, videoRef);
  const { active, wake, hide } = useIdleControls();
  const showControls = active || !playing;

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }, []);

  const seek = useCallback((seconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    const end = Number.isFinite(video.duration) ? video.duration : seconds;
    video.currentTime = Math.max(0, Math.min(seconds, end));
    setTime(video.currentTime);
  }, []);

  const skip = useCallback((delta: number) => seek((videoRef.current?.currentTime ?? 0) + delta), [seek]);

  const changeVolume = (next: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = Math.max(0, Math.min(1, next));
    video.muted = false;
  };
  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.volume === 0) video.volume = 1;
    else video.muted = !video.muted;
  };
  const changeRate = (next: number) => {
    if (videoRef.current) videoRef.current.playbackRate = next;
  };

  const onSurfaceTap = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    lastPointer.current = e.pointerType;
    if (e.pointerType === "mouse") return togglePlay();

    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const isDouble = e.timeStamp - lastTap.current < DOUBLE_TAP_MS;
    lastTap.current = e.timeStamp;
    if (isDouble && (x < 0.35 || x > 0.65)) {
      skip(x < 0.5 ? -10 : 10);
      wake();
    } else if (active && playing) hide();
    else wake();
  };

  // Phones also report a double tap as a double click; there it means skip, not full screen.
  const onSurfaceDoubleClick = () => {
    if (lastPointer.current === "mouse") toggleFullscreen();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    wake();
    const target = e.target as HTMLElement;
    if (target.tagName === "SELECT") return;
    const onRange = target.tagName === "INPUT";
    const key = e.key.toLowerCase();
    // Sliders and buttons keep their own keys.
    if (onRange && key.startsWith("arrow")) return;
    if (target.tagName === "BUTTON" && key === " ") return;

    const actions: Record<string, () => void> = {
      " ": togglePlay,
      k: togglePlay,
      arrowleft: () => skip(-5),
      arrowright: () => skip(5),
      j: () => skip(-10),
      l: () => skip(10),
      arrowup: () => changeVolume((videoRef.current?.volume ?? 1) + 0.1),
      arrowdown: () => changeVolume((videoRef.current?.volume ?? 1) - 0.1),
      m: toggleMute,
      f: toggleFullscreen,
    };
    const action = actions[key];
    if (!action) return;
    e.preventDefault();
    action();
  };

  return (
    <div
      ref={frameRef}
      role="group"
      aria-label={`Video: ${title}`}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onFocus={wake}
      onPointerMove={(e) => e.pointerType === "mouse" && wake()}
      onPointerLeave={(e) => e.pointerType === "mouse" && hide()}
      className={cn("relative aspect-video max-h-[100svh] select-none overflow-hidden bg-board-deep text-chalk", !showControls && "cursor-none", className, isFullscreen && "mx-0 max-h-none rounded-none sm:rounded-none")}
    >
      <video
        ref={videoRef}
        playsInline
        preload="metadata"
        poster={poster ?? undefined}
        className="size-full object-contain"
        onPlay={() => { setPlaying(true); wake(); }}
        onPause={() => setPlaying(false)}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onProgress={(e) => { const b = e.currentTarget.buffered; if (b.length) setBuffered(b.end(b.length - 1)); }}
        onVolumeChange={(e) => { setVolume(e.currentTarget.volume); setMuted(e.currentTarget.muted); }}
        onRateChange={(e) => setRate(e.currentTarget.playbackRate)}
      />

      {failed ? (
        <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-board-deep p-6 text-center">
          <p>This video didn’t load. Check your connection, then try again.</p>
          <button type="button" onClick={retry} className={buttonStyles({ tone: "marigold" })}>Try again</button>
        </div>
      ) : (
        <>
          <div aria-hidden className="absolute inset-0 touch-manipulation" onPointerUp={onSurfaceTap} onDoubleClick={onSurfaceDoubleClick} />
          {waiting && playing && <LoaderCircle role="status" aria-label="Loading video" className="pointer-events-none absolute inset-0 m-auto size-12 animate-spin" />}
          <div className={cn("absolute inset-x-0 bottom-0 transition-opacity duration-200", !showControls && "pointer-events-none opacity-0")}>
            <PlayerControls
              playing={playing} time={time} duration={duration} buffered={buffered} volume={volume} muted={muted} rate={rate}
              qualities={options} quality={quality} isFullscreen={isFullscreen}
              onTogglePlay={togglePlay} onSeek={seek} onSkip={skip} onVolume={changeVolume} onToggleMute={toggleMute}
              onRate={changeRate} onQuality={selectQuality} onToggleFullscreen={toggleFullscreen}
            />
          </div>
          {!playing && (
            <button type="button" aria-label={`Play ${title}`} onClick={togglePlay} className="absolute inset-x-0 bottom-20 top-0 m-auto grid size-14 sm:bottom-0 sm:size-18 place-items-center rounded-full bg-marigold text-ink hover:bg-marigold-soft">
              <Play aria-hidden className="ml-0.5 size-6 sm:ml-1 sm:size-8 fill-current" />
            </button>
          )}
        </>
      )}
    </div>
  );
}
