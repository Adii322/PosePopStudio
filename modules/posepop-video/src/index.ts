import { Platform } from 'react-native';
import { requireNativeModule } from 'expo-modules-core';

export type VideoPhotoInput = {
  id: string;
  uri: string;
};

export type VideoExportOptions = {
  width: number;
  height: number;
  fps: number;
  photoDuration: number;
  endCardDuration: number;
  transitionDuration: number;
  motionAmount: number;
  endCardUri?: string | null;
  music?: {
    uri: string;
    trimStart: number;
    trimEnd: number;
    volume: number;
    fadeIn: number;
    fadeOut: number;
  } | null;
};

export type VideoExportResult = {
  uri: string;
  duration: number;
  width: number;
  height: number;
};

let nativeModule: any = null;
if (Platform.OS === 'ios') {
  try {
    nativeModule = requireNativeModule('PosePopVideo');
  } catch {
    // The video renderer is available only in a native iOS build, not Expo Go.
    nativeModule = null;
  }
}

export const isPosePopVideoAvailable = Boolean(nativeModule?.renderVideo);

export async function renderPosePopVideo(
  photos: VideoPhotoInput[],
  options: VideoExportOptions,
): Promise<VideoExportResult> {
  if (!nativeModule?.renderVideo) {
    throw new Error('Renderer video PosePop belum tersedia. Jalankan build native iOS melalui Codemagic, lalu coba lagi.');
  }
  return nativeModule.renderVideo(photos, options);
}
