"use client";

import { useEffect, useRef, useState } from "react";
import { formatTime } from "@/lib/format";

type Props = { time: number; duration: number; buffered: number; onSeek: (seconds: number) => void };

export function SeekBar({ time, duration, buffered, onSeek }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [scrub, setScrub] = useState<number | null>(null);

  // The native "change" event fires once, when the drag or key press ends.
  // Seeking only then keeps dragging smooth on slow connections.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const commit = () => {
      onSeek(Number(input.value));
      setScrub(null);
    };
    input.addEventListener("change", commit);
    return () => input.removeEventListener("change", commit);
  }, [onSeek]);

  const value = Math.min(scrub ?? time, duration || 0);
  const percent = (n: number) => `${duration ? Math.min(100, (n / duration) * 100) : 0}%`;

  return (
    <div className="relative flex h-8 items-center">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-chalk/30">
        <div className="absolute inset-y-0 left-0 bg-chalk/40" style={{ width: percent(buffered) }} />
        <div className="absolute inset-y-0 left-0 bg-marigold" style={{ width: percent(value) }} />
      </div>
      <input
        ref={inputRef}
        type="range"
        min={0}
        max={duration || 0}
        step={0.1}
        value={value}
        disabled={!duration}
        onChange={(e) => setScrub(Number(e.target.value))}
        aria-label="Seek"
        aria-valuetext={`${formatTime(value)} of ${formatTime(duration)}`}
        className="player-range relative w-full touch-none"
      />
    </div>
  );
}
