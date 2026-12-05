export type MusicMood = 'cute' | 'romantic' | 'vintage' | 'happy' | 'chill' | 'memories' | 'cinematic';

export type MusicTrack = {
  id: string;
  name: string;
  uri: string;
  mimeType?: string | null;
  size?: number;
  category: MusicMood;
  addedAt: string;
};

export type MusicMixConfig = {
  trackId: string;
  trackName: string;
  uri: string;
  category: MusicMood;
  trimStart: number;
  trimEnd: number;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  updatedAt: string;
};
