import { Platform } from 'react-native';
import { requireNativeModule, requireNativeViewManager } from 'expo-modules-core';

export type PoseJoint = {
  name: string;
  x: number;
  y: number;
  z: number;
  confidence?: number;
};

export type DetectedTemplateSlot = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type AnalyzedTemplate = {
  frameUri: string;
  width: number;
  height: number;
  slots: DetectedTemplateSlot[];
  slotCount: number;
};

let nativeModule: any = null;
let FaceARView: any = null;
let BodyARView: any = null;
let Pose3DView: any = null;
const nativeErrors: string[] = [];

if (Platform.OS === 'ios') {
  try {
    nativeModule = requireNativeModule('PosePopAR');
  } catch (error: any) {
    nativeErrors.push(`PosePopAR module: ${error?.message || String(error)}`);
  }

  // Resolve each view independently. A missing optional view must not disable
  // Face FX or the native photo/template APIs when another manager is absent.
  if (nativeModule) {
    try { FaceARView = requireNativeViewManager('PosePopAR', 'FaceARView'); }
    catch (error: any) { nativeErrors.push(`FaceARView: ${error?.message || String(error)}`); }
    try { BodyARView = requireNativeViewManager('PosePopAR', 'BodyARView'); }
    catch (error: any) { nativeErrors.push(`BodyARView: ${error?.message || String(error)}`); }
    try { Pose3DView = requireNativeViewManager('PosePopAR', 'Pose3DView'); }
    catch (error: any) { nativeErrors.push(`Pose3DView: ${error?.message || String(error)}`); }
  }
}

export const NativeFaceARView = FaceARView;
export const NativeBodyARView = BodyARView;
export const NativePose3DView = Pose3DView;
export const isFaceARAvailable = Boolean(nativeModule && FaceARView);
export const isBodyARAvailable = Boolean(nativeModule && BodyARView);
export const isPose3DViewAvailable = Boolean(nativeModule && Pose3DView);
export const isPosePopNativeAvailable = Boolean(nativeModule);
export const posePopNativeDiagnostics = Platform.OS !== 'ios'
  ? 'Native AR/filter/template modules hanya tersedia pada iOS.'
  : nativeModule
    ? (nativeErrors.length ? nativeErrors.join(' | ') : 'Native PosePopAR module berhasil dimuat.')
    : (nativeErrors.join(' | ') || 'PosePopAR module belum dimuat. Buat ulang IPA setelah native module ikut terpasang.');

export async function analyzePoseImage(uri: string): Promise<{ joints: PoseJoint[]; source: string; note: string }> {
  if (!nativeModule?.analyzePoseImage) {
    throw new Error('Analisis pose 3D memerlukan build native PosePop terbaru, bukan Expo Go.');
  }
  return nativeModule.analyzePoseImage(uri);
}

export async function applyPhotoFilter(uri: string, filter: string, intensity = 0.75): Promise<string | null> {
  if (!nativeModule?.applyPhotoFilter) return null;
  return nativeModule.applyPhotoFilter(uri, filter, intensity);
}

export async function autoCropPhoto(uri: string, targetAspectRatio: number): Promise<string | null> {
  if (!nativeModule?.autoCropPhoto) return null;
  const safeRatio = Math.max(0.35, Math.min(2.4, targetAspectRatio));
  return nativeModule.autoCropPhoto(uri, safeRatio);
}

export async function analyzeTemplate(uri: string): Promise<AnalyzedTemplate> {
  if (!nativeModule?.analyzeTemplate) {
    throw new Error('Deteksi frame otomatis memerlukan build native PosePop terbaru.');
  }
  return nativeModule.analyzeTemplate(uri);
}
