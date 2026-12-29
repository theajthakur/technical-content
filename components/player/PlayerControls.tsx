"use client";

import { Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SeekBar } from "./SeekBar";
import type { QualityOption } from "./use-video-source";

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];

function IconButton({ label, className, ...props }: { label: string } & React.ComponentProps<"button">) {
  return (
    <button type="button" aria-label={label} title={label} className={cn("grid size-11 shrink-0 place-items-center rounded-lg hover:bg-chalk/15 [&_svg]:size-5", className)} {...props} />
  );
}

function MenuSelect({ label, value, options, onChange }: { label: string; value: string; options: QualityOption[]; onChange: (value: string) => void }) {
  return (
    <select
      aria-label={label}
      title={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-11 shrink-0 cursor-pointer appearance-none rounded-lg bg-transparent px-2 text-center text-sm font-medium hover:bg-chalk/15 sm:px-3"
    >
      {options.map((o) => <option key={o.value} value={o.value} className="bg-board-deep text-chalk">{o.label}</option>)}
    </select>
  );
}

type Props = {
  playing: boolean; time: number; duration: number; buffered: number; volume: number; muted: boolean; rate: number;
  qualities: QualityOption[]; quality: string; isFullscreen: boolean;
  onTogglePlay: () => void; onSeek: (seconds: number) => void; onSkip: (delta: number) => void;
  onVolume: (volume: number) => void; onToggleMute: () => void; onRate: (rate: number) => void;
  onQuality: (value: string) => void; onToggleFullscreen: () => void;
};

export function PlayerControls(p: Props) {
  const silent = p.muted || p.volume === 0;
  return (
    <div className="bg-linear-to-t from-black/85 to-transparent px-2 pb-1 pt-10 sm:px-4 sm:pb-2">
      <SeekBar time={p.time} duration={p.duration} buffered={p.buffered} onSeek={p.onSeek} />
      <div className="flex items-center">
        <IconButton label={p.playing ? "Pause" : "Play"} onClick={p.onTogglePlay}>{p.playing ? <Pause /> : <Play />}</IconButton>
        <IconButton label="Back 10 seconds" onClick={() => p.onSkip(-10)} className="hidden sm:grid"><RotateCcw /></IconButton>
        <IconButton label="Forward 10 seconds" onClick={() => p.onSkip(10)} className="hidden sm:grid"><RotateCw /></IconButton>
        <IconButton label={silent ? "Unmute" : "Mute"} onClick={p.onToggleMute}>{silent ? <VolumeX /> : <Volume2 />}</IconButton>
        <input
          type="range" min={0} max={1} step={0.05} value={silent ? 0 : p.volume}
          onChange={(e) => p.onVolume(Number(e.target.value))}
          aria-label="Volume"
          className="player-range player-range-track hidden w-20 sm:block pointer-coarse:hidden"
        />
        <span className="whitespace-nowrap px-1.5 text-[13px] tabular-nums sm:px-3 sm:text-sm">{formatTime(p.time)} / {formatTime(p.duration)}</span>
        <span className="flex-1" />
        <MenuSelect label="Speed" value={String(p.rate)} options={SPEEDS.map((s) => ({ value: String(s), label: `${s}×` }))} onChange={(v) => p.onRate(Number(v))} />
        {p.qualities.length > 1 && <MenuSelect label="Quality" value={p.quality} options={p.qualities} onChange={p.onQuality} />}
        <IconButton label={p.isFullscreen ? "Exit full screen" : "Full screen"} onClick={p.onToggleFullscreen}>{p.isFullscreen ? <Minimize /> : <Maximize />}</IconButton>
      </div>
    </div>
  );
}
