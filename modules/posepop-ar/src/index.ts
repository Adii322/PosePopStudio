import { Platform } from 'react-native';
import { requireNativeModule, requireNativeViewManager } from 'expo-modules-core';

export type PoseJoint = {
  name: string;
  x: number;
  y: number;
  z: number;
  confidence?: number;
};

let nativeModule: any = null;
let FaceARView: any = null;
let BodyARView: any = null;
let Pose3DView: any = null;

if (Platform.OS === 'ios') {
  try {
    nativeModule = requireNativeModule('PosePopAR');
    FaceARView = requireNativeViewManager('PosePopAR', 'FaceARView');
    BodyARView = requireNativeViewManager('PosePopAR', 'BodyARView');
    Pose3DView = requireNativeViewManager('PosePopAR', 'Pose3DView');
  } catch {
    // Native AR/3D views are unavailable in Expo Go. Standard camera features remain usable.
    nativeModule = null;
    FaceARView = null;
    BodyARView = null;
    Pose3DView = null;
  }
}

export const NativeFaceARView = FaceARView;
export const NativeBodyARView = BodyARView;
export const NativePose3DView = Pose3DView;
export const isFaceARAvailable = Boolean(nativeModule && FaceARView);
export const isBodyARAvailable = Boolean(nativeModule && BodyARView);
export const isPose3DViewAvailable = Boolean(nativeModule && Pose3DView);
export const isPosePopNativeAvailable = Boolean(nativeModule && FaceARView && BodyARView && Pose3DView);

export async function analyzePoseImage(uri: string): Promise<{ joints: PoseJoint[]; source: string; note: string }> {
  if (!nativeModule?.analyzePoseImage) {
    throw new Error('Analisis pose 3D memerlukan build native PosePop, bukan Expo Go.');
  }
  return nativeModule.analyzePoseImage(uri);
}

export async function applyPhotoFilter(uri: string, filter: string, intensity = 0.75): Promise<string | null> {
  if (!nativeModule?.applyPhotoFilter) return null;
  return nativeModule.applyPhotoFilter(uri, filter, intensity);
}
