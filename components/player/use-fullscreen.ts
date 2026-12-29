"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

type IosVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };
type LockableOrientation = ScreenOrientation & { lock?: (o: "landscape") => Promise<void> };

export function useFullscreen(frameRef: RefObject<HTMLElement | null>, videoRef: RefObject<HTMLVideoElement | null>) {
  const [isFullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement !== null && document.fullscreenElement === frameRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [frameRef]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) return await document.exitFullscreen();
      if (frameRef.current?.requestFullscreen) {
        await frameRef.current.requestFullscreen();
        // Phones only; desktops reject this, which is fine.
        await (screen.orientation as LockableOrientation)?.lock?.("landscape").catch(() => {});
        return;
      }
      // iPhone can only make the video element itself full screen.
      (videoRef.current as IosVideo | null)?.webkitEnterFullscreen?.();
    } catch {
      // The browser refused; the inline player still works.
    }
  }, [frameRef, videoRef]);

  return { isFullscreen, toggleFullscreen };
}
