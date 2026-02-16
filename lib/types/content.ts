export interface VideoResolution {
  width: number;
  height: number;
  url: string;
}

export interface VideoContent {
  title: string;
  videos: VideoResolution[];
}

export interface Section {
  section: string;
  videos: VideoContent[];
}
