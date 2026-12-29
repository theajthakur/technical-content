/** Openly licensed clips (Blender Foundation films, CC BY) used as stand-ins. */
export type MockVideo = {
  durationSeconds: number;
  sources: { label: string; width?: number; height?: number; url: string; format: string; contentType: string; bytes?: number }[];
};

const clip = (dir: string, name: string, bytes: [number, number, number]): MockVideo => ({
  durationSeconds: 10,
  sources: ([[1920, 1080], [1280, 720], [640, 360]] as const).map(([width, height], i) => ({
    label: `${height}p`,
    width,
    height,
    url: `https://test-videos.co.uk/vids/${dir}/mp4/h264/${height}/${name}_${height}_10s_1MB.mp4`,
    format: "mp4",
    contentType: "video/mp4",
    bytes: bytes[i],
  })),
});

export const MEDIA = {
  bunnyClip: clip("bigbuckbunny", "Big_Buck_Bunny", [1046987, 969201, 991017]),
  sintelClip: clip("sintel", "Sintel", [1048061, 1047954, 1047614]),
  sintelTrailer: {
    durationSeconds: 52,
    sources: [{ label: "480p", width: 854, height: 480, url: "https://media.w3.org/2010/05/sintel/trailer.mp4", format: "mp4", contentType: "video/mp4", bytes: 4372373 }],
  },
  bunnyStream: {
    durationSeconds: 634,
    sources: [{ label: "hls", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", format: "m3u8", contentType: "application/vnd.apple.mpegurl" }],
  },
} satisfies Record<string, MockVideo>;

export type MediaKey = keyof typeof MEDIA;
