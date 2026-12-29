"use client";

import type Hls from "hls.js";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { VideoSource } from "@/lib/courses/types";

export type QualityOption = { value: string; label: string };

const AUTO: QualityOption = { value: "auto", label: "Auto" };

/** Smallest file that still fills the player on this screen. Sources are sorted tallest first. */
function pickFile(files: VideoSource[], video: HTMLVideoElement): number {
  const needed = video.clientHeight * Math.min(window.devicePixelRatio || 1, 2);
  let best = 0;
  files.forEach((f, i) => {
    if (f.height !== null && f.height >= needed * 0.9) best = i;
  });
  return best;
}

/**
 * Attaches the right source to the video element.
 * HLS adapts to the connection; plain files switch quality in place, keeping the position.
 */
export function useVideoSource(videoRef: RefObject<HTMLVideoElement | null>, sources: VideoSource[]) {
  const [options, setOptions] = useState<QualityOption[]>([]);
  const [quality, setQuality] = useState("auto");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const selectRef = useRef<(value: string) => void>(() => {});

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;
    let hls: Hls | null = null;
    const cleanups: (() => void)[] = [];
    const files = sources.filter((s) => s.type === "file");
    const stream = sources.find((s) => s.type === "hls");

    const playFiles = () => {
      if (files.length === 0) return setFailed(true);
      const broken = new Set<number>();
      let current = pickFile(files, video);

      const load = (index: number) => {
        const { currentTime, paused, playbackRate } = video;
        current = index;
        setQuality(String(index));
        video.src = files[index].url;
        // Loading a new file resets both of these.
        video.addEventListener("loadedmetadata", () => {
          if (currentTime > 0) video.currentTime = currentTime;
          video.playbackRate = playbackRate;
        }, { once: true });
        if (!paused) video.play().catch(() => {});
      };
      const onError = () => {
        broken.add(current);
        const next = files.findIndex((_, i) => !broken.has(i));
        if (next === -1) setFailed(true);
        else load(next);
      };

      setOptions(files.map((f, i) => ({ value: String(i), label: f.label })));
      selectRef.current = (value) => load(Number(value));
      video.addEventListener("error", onError);
      cleanups.push(() => video.removeEventListener("error", onError));
      load(current);
    };

    const playStream = async (url: string) => {
      const { default: HlsPlayer } = await import("hls.js");
      if (cancelled) return;

      if (!HlsPlayer.isSupported()) {
        // iPhone Safari plays HLS itself and picks the quality.
        if (!video.canPlayType("application/vnd.apple.mpegurl")) return playFiles();
        const onError = () => setFailed(true);
        video.addEventListener("error", onError);
        cleanups.push(() => video.removeEventListener("error", onError));
        video.src = url;
        return;
      }

      const player = new HlsPlayer({ capLevelToPlayerSize: true, maxBufferLength: 30, backBufferLength: 60 });
      hls = player;
      let recoveredMedia = false;
      player.on(HlsPlayer.Events.MANIFEST_PARSED, () => {
        const levels = player.levels
          .map((level, i) => ({ value: String(i), label: `${level.height}p`, height: level.height }))
          .sort((a, b) => b.height - a.height);
        setOptions([AUTO, ...levels.map(({ value, label }) => ({ value, label }))]);
      });
      player.on(HlsPlayer.Events.ERROR, (_, data) => {
        if (!data.fatal) return;
        if (data.type === HlsPlayer.ErrorTypes.MEDIA_ERROR && !recoveredMedia) {
          recoveredMedia = true;
          player.recoverMediaError();
          return;
        }
        player.destroy();
        hls = null;
        playFiles();
      });
      selectRef.current = (value) => {
        setQuality(value);
        player.nextLevel = value === "auto" ? -1 : Number(value);
      };
      player.loadSource(url);
      player.attachMedia(video);
    };

    if (stream) playStream(stream.url).catch(() => !cancelled && playFiles());
    else playFiles();

    return () => {
      cancelled = true;
      cleanups.forEach((fn) => fn());
      hls?.destroy();
      video.removeAttribute("src");
      video.load();
    };
  }, [videoRef, sources, attempt]);

  const selectQuality = useCallback((value: string) => selectRef.current(value), []);
  const retry = useCallback(() => {
    setFailed(false);
    setQuality("auto");
    setAttempt((n) => n + 1);
  }, []);

  return { options, quality, selectQuality, failed, retry };
}
