import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  ImageSourcePropType,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ViewShot from 'react-native-view-shot';
import StudioIconButton from './src/components/StudioIconButton';
import { palette } from './src/theme/tokens';
import PhotoStripCanvas from './src/templates/PhotoStripCanvas';
import MusicStudio from './src/music/MusicStudio';
import type { MusicMixConfig } from './src/music/types';
import VideoStudio from './src/video/VideoStudio';
import { TEMPLATES, TEMPLATE_CATEGORIES, getTemplate, getDefaultPhotoLayout, getPhotoLayoutOptions, getPhotoFrameAspectRatio, getPhotoGrid, type TemplateId, type TemplateCategory, type PhotoLayoutPreset } from './src/templates/catalog';
import { Camera, Images, LayoutGrid, PersonStanding, Users, Zap, RefreshCw, Timer, Sparkles, ScanFace, ChevronRight, ChevronLeft, Check, Heart, SlidersHorizontal, Share2, ImagePlus, Aperture, Film, Palette, Cloud, Star, Eye, Crown, Ticket, Flower2, Download, Focus, Smile, RotateCcw, Trash2, X, Play, ZoomIn, ZoomOut, Replace, ArrowUp, ArrowDown, Crop, CheckCircle2, Layers, Music2, AudioLines } from 'lucide-react-native';
import {
  NativeFaceARView, NativeBodyARView, NativePose3DView,
  isPosePopNativeAvailable, isFaceARAvailable, analyzePoseImage, applyPhotoFilter, analyzeTemplate, autoCropPhoto, posePopNativeDiagnostics,
} from './modules/posepop-ar/src';

type Screen = 'home' | 'setup' | 'poseSetup' | 'captureSetup' | 'camera' | 'templates' | 'poses' | 'gallery' | 'review' | 'result' | 'faceAR' | 'bodyAR' | 'music' | 'video';
type CaptureMode = 'single' | 'strip';
type Facing = 'front' | 'back';
type CaptureFlow = 'manual' | 'automatic';
type PoseMode = 'solo' | 'duo' | 'trio';
type CustomFrameSlot = { x: number; y: number; width: number; height: number };
type CustomFrame = { uri: string; width: number; height: number; slots: CustomFrameSlot[]; name: string };
type FilterId = 'none' | 'cream' | 'blush' | 'dream' | 'film' | 'chrome' | 'noir' | 'fade' | 'vivid';
type PoseJoint = { name: string; x: number; y: number; z: number; confidence?: number };
type Pose = { id: string; name: string; hint: string; source: ImageSourcePropType };
type Photo = { id: string; uri: string; width?: number; height?: number; source?: 'camera' | 'library'; cropZoom?: number; cropX?: number; cropY?: number; fitMode?: 'cover' | 'contain'; sticker?: string; frameAspectRatio?: number; originalUri?: string; filterId?: FilterId; filterIntensity?: number };
type SavedItem = { id: string; uri: string; createdAt: string; title: string };
type FrameCaptureSettings = { filterId: FilterId; filterIntensity: number; faceFxEnabled: boolean; faceEffect: string; faceEffectMode: FaceEffectMode; faceEffectIntensity: number; sticker: string };

const BLUE = palette.brand;
const DEEP = palette.ink;
const SOFT = palette.brandPale;
const MUTED = palette.muted;
const HISTORY_KEY = '@posepop/saved-v1';

const POSES: Pose[] = [
  { id: 'pose-01', name: 'One hand hair', hint: 'Tangan ke rambut, satu kaki sedikit miring', source: require('./assets/poses/pose-01.png') },
  { id: 'pose-02', name: 'Mini heart', hint: 'Bentuk hati di depan dada', source: require('./assets/poses/pose-02.png') },
  { id: 'pose-03', name: 'Double peace', hint: 'Peace sign dan kaki menyilang', source: require('./assets/poses/pose-03.png') },
  { id: 'pose-04', name: 'Little wave', hint: 'Lambaikan tangan dan putar badan', source: require('./assets/poses/pose-04.png') },
  { id: 'pose-05', name: 'Cute cheeks', hint: 'Kedua tangan di pipi', source: require('./assets/poses/pose-05.png') },
  { id: 'pose-06', name: 'Soft sit', hint: 'Pose duduk yang santai', source: require('./assets/poses/pose-06.png') },
];

const DUO_POSES: Pose[] = [
  { id: 'duo-01', name: 'Duo · Thumbs Up', hint: 'Berdiri berdampingan dan acungkan jempol', source: require('./assets/poses/group-duo-01.png') },
  { id: 'duo-02', name: 'Duo · Heart', hint: 'Buat simbol hati bersama di depan dada', source: require('./assets/poses/group-duo-02.png') },
  { id: 'duo-03', name: 'Duo · Back to Back', hint: 'Berdiri saling membelakangi dengan pose santai', source: require('./assets/poses/group-duo-03.png') },
  { id: 'duo-04', name: 'Duo · High Five', hint: 'Angkat tangan dan lakukan high-five', source: require('./assets/poses/group-duo-04.png') },
  { id: 'duo-05', name: 'Duo · Peace', hint: 'Berikan peace sign ke arah kamera', source: require('./assets/poses/group-duo-05.png') },
  { id: 'duo-06', name: 'Duo · Squat', hint: 'Pose rendah yang kompak bersama', source: require('./assets/poses/group-duo-06.png') },
];

const TRIO_POSES: Pose[] = [
  { id: 'trio-01', name: 'Trio · Heart Group', hint: 'Berdiri rapat membentuk komposisi hati', source: require('./assets/poses/group-trio-01.png') },
  { id: 'trio-02', name: 'Trio · Victory', hint: 'Tiga orang menunjukkan pose kemenangan', source: require('./assets/poses/group-trio-02.png') },
  { id: 'trio-03', name: 'Trio · Back to Back', hint: 'Bertiga dalam pose saling mengisi', source: require('./assets/poses/group-trio-03.png') },
  { id: 'trio-04', name: 'Trio · Triangle', hint: 'Susun posisi bertingkat seperti segitiga', source: require('./assets/poses/group-trio-04.png') },
  { id: 'trio-05', name: 'Trio · Fun Pose', hint: 'Pose ceria dengan variasi tangan', source: require('./assets/poses/group-trio-05.png') },
  { id: 'trio-06', name: 'Trio · Squat Group', hint: 'Pose jongkok bersama untuk foto lucu', source: require('./assets/poses/group-trio-06.png') },
];
const ALL_POSES = [...POSES, ...DUO_POSES, ...TRIO_POSES];

const FILTERS: { id: FilterId; name: string; tint: string; icon: React.ComponentType<any>; note: string }[] = [
  { id: 'none', name: 'Original', tint: 'transparent', icon: Aperture, note: 'Warna asli' },
  { id: 'cream', name: 'Cream Glow', tint: 'rgba(255,214,155,0.10)', icon: Cloud, note: 'Hangat, skin tone lembut' },
  { id: 'blush', name: 'Blush', tint: 'rgba(246,143,185,0.10)', icon: Heart, note: 'Pink pastel dan cerah' },
  { id: 'dream', name: 'Dream', tint: 'rgba(177,157,255,0.12)', icon: Sparkles, note: 'Soft bloom dan dreamy' },
  { id: 'film', name: 'Film 90s', tint: 'rgba(173,133,82,0.10)', icon: Film, note: 'Analog hangat dan vignette' },
  { id: 'chrome', name: 'Chrome', tint: 'rgba(106,190,255,0.08)', icon: Palette, note: 'Kontras dan warna pop' },
  { id: 'noir', name: 'Noir', tint: 'rgba(38,47,63,0.10)', icon: Eye, note: 'Hitam putih' },
  { id: 'fade', name: 'Soft Fade', tint: 'rgba(226,217,201,0.10)', icon: Cloud, note: 'Matte lembut' },
  { id: 'vivid', name: 'Vivid', tint: 'rgba(255,120,120,0.06)', icon: Flower2, note: 'Warna tajam dan hidup' },
];
type FaceEffectMode = '2d' | '3d';
type FaceEffectCategory = 'all' | 'glasses' | 'cute' | 'animal' | 'decor';
type FaceEffect = { id: string; name: string; mode: FaceEffectMode; category: Exclude<FaceEffectCategory, 'all'>; icon: React.ComponentType<any>; note: string };
const FACE_EFFECTS: FaceEffect[] = [
  { id: 'heart-glasses', name: 'Heart Shades', mode: '2d', category: 'glasses', icon: Heart, note: 'Kacamata hati 2D mengikuti posisi mata' },
  { id: 'pink-glasses', name: 'Pink Frames', mode: '2d', category: 'glasses', icon: ScanFace, note: 'Frame pink transparan di area mata' },
  { id: 'cat-whiskers', name: 'Cat Whiskers', mode: '2d', category: 'animal', icon: Sparkles, note: 'Kumis dan hidung kucing' },
  { id: 'cat-nose', name: 'Tiny Cat Nose', mode: '2d', category: 'animal', icon: Heart, note: 'Hidung dan mulut kucing' },
  { id: 'soft-mustache', name: 'Soft Mustache', mode: '2d', category: 'cute', icon: Smile, note: 'Kumis kecil gaya retro' },
  { id: 'soft-blush', name: 'Soft Blush', mode: '2d', category: 'cute', icon: Flower2, note: 'Pipi merona lembut' },
  { id: 'flower-crown', name: 'Flower Crown', mode: '2d', category: 'decor', icon: Flower2, note: 'Mahkota bunga di atas wajah' },
  { id: 'bow-ribbon', name: 'Bow Ribbon', mode: '2d', category: 'cute', icon: Heart, note: 'Pita pink pada sisi kepala' },
  { id: 'sparkle-freckles', name: 'Star Freckles', mode: '2d', category: 'decor', icon: Star, note: 'Freckles dekoratif di pipi' },
  { id: 'face-contour', name: 'Face Contour', mode: '2d', category: 'decor', icon: Focus, note: 'Garis kontur mesh wajah ARKit' },
  { id: 'floating-hearts', name: 'Floating Hearts', mode: '2d', category: 'decor', icon: Heart, note: 'Hati dan kilau di sekitar kepala' },
  { id: 'glasses', name: 'Classic Glasses', mode: '3d', category: 'glasses', icon: ScanFace, note: 'Kacamata geometris 3D' },
  { id: 'sunglasses', name: 'Sunglasses', mode: '3d', category: 'glasses', icon: Eye, note: 'Lensa gelap 3D' },
  { id: 'bunny', name: 'Bunny Ears', mode: '3d', category: 'animal', icon: Sparkles, note: 'Telinga kelinci 3D' },
  { id: 'cat', name: 'Cat Ears', mode: '3d', category: 'animal', icon: Heart, note: 'Telinga kucing dan blush' },
  { id: 'bear', name: 'Teddy Ears', mode: '3d', category: 'animal', icon: Star, note: 'Telinga beruang 3D' },
  { id: 'crown', name: 'Princess Crown', mode: '3d', category: 'decor', icon: Crown, note: 'Mahkota kecil 3D' },
  { id: 'hat', name: 'Blue Cap', mode: '3d', category: 'cute', icon: Ticket, note: 'Topi 3D mengikuti kepala' },
  { id: 'rainbow', name: 'Rainbow Halo', mode: '3d', category: 'decor', icon: Cloud, note: 'Halo pelangi 3D' },
  { id: 'heart', name: 'Heart Pop', mode: '3d', category: 'cute', icon: Heart, note: 'Hati dan pipi merona 3D' },
];
const FACE_FAVORITES_KEY = '@posepop/face-favorites-v1';
const FACE_CATEGORIES: { id: FaceEffectCategory; label: string; icon: React.ComponentType<any> }[] = [
  { id: 'all', label: 'All', icon: Sparkles },
  { id: 'glasses', label: 'Glasses', icon: Eye },
  { id: 'cute', label: 'Cute', icon: Heart },
  { id: 'animal', label: 'Animals', icon: Star },
  { id: 'decor', label: 'Decor', icon: Flower2 },
];

const BUILTIN_POSES: Record<string, PoseJoint[]> = {
  'pose-01': [
    { name: 'topHead', x: 0, y: 1.18, z: 0 }, { name: 'centerHead', x: 0, y: 1.04, z: 0 }, { name: 'centerShoulder', x: 0, y: 0.78, z: 0 },
    { name: 'leftShoulder', x: -0.22, y: 0.76, z: 0 }, { name: 'rightShoulder', x: 0.22, y: 0.76, z: 0 },
    { name: 'leftElbow', x: -0.35, y: 0.93, z: 0.02 }, { name: 'leftWrist', x: -0.17, y: 1.15, z: 0.04 },
    { name: 'rightElbow', x: 0.36, y: 0.55, z: 0 }, { name: 'rightWrist', x: 0.22, y: 0.43, z: 0.03 },
    { name: 'spine', x: 0, y: 0.38, z: 0 }, { name: 'root', x: 0, y: 0, z: 0 },
    { name: 'leftHip', x: -0.13, y: -0.02, z: 0 }, { name: 'rightHip', x: 0.13, y: -0.02, z: 0 },
    { name: 'leftKnee', x: -0.18, y: -0.5, z: 0.02 }, { name: 'leftAnkle', x: -0.22, y: -1.0, z: 0.02 },
    { name: 'rightKnee', x: 0.17, y: -0.48, z: -0.04 }, { name: 'rightAnkle', x: 0.24, y: -0.98, z: -0.06 },
  ],
  'pose-02': [
    { name: 'topHead', x: 0, y: 1.18, z: 0 }, { name: 'centerHead', x: 0, y: 1.04, z: 0 }, { name: 'centerShoulder', x: 0, y: 0.78, z: 0 },
    { name: 'leftShoulder', x: -0.22, y: 0.76, z: 0 }, { name: 'rightShoulder', x: 0.22, y: 0.76, z: 0 },
    { name: 'leftElbow', x: -0.23, y: 0.62, z: 0 }, { name: 'leftWrist', x: -0.05, y: 0.91, z: 0.04 },
    { name: 'rightElbow', x: 0.23, y: 0.62, z: 0 }, { name: 'rightWrist', x: 0.05, y: 0.91, z: 0.04 },
    { name: 'spine', x: 0, y: 0.38, z: 0 }, { name: 'root', x: 0, y: 0, z: 0 },
    { name: 'leftHip', x: -0.13, y: -0.02, z: 0 }, { name: 'rightHip', x: 0.13, y: -0.02, z: 0 },
    { name: 'leftKnee', x: -0.15, y: -0.52, z: 0 }, { name: 'leftAnkle', x: -0.16, y: -1.0, z: 0 },
    { name: 'rightKnee', x: 0.15, y: -0.52, z: 0 }, { name: 'rightAnkle', x: 0.16, y: -1.0, z: 0 },
  ],
  'pose-03': [
    { name: 'topHead', x: 0, y: 1.18, z: 0 }, { name: 'centerHead', x: 0, y: 1.04, z: 0 }, { name: 'centerShoulder', x: 0, y: 0.78, z: 0 },
    { name: 'leftShoulder', x: -0.22, y: 0.76, z: 0 }, { name: 'rightShoulder', x: 0.22, y: 0.76, z: 0 },
    { name: 'leftElbow', x: -0.35, y: 0.96, z: 0 }, { name: 'leftWrist', x: -0.42, y: 1.13, z: 0.03 },
    { name: 'rightElbow', x: 0.36, y: 0.96, z: 0 }, { name: 'rightWrist', x: 0.42, y: 1.13, z: 0.03 },
    { name: 'spine', x: 0, y: 0.38, z: 0 }, { name: 'root', x: 0, y: 0, z: 0 },
    { name: 'leftHip', x: -0.13, y: -0.02, z: 0 }, { name: 'rightHip', x: 0.13, y: -0.02, z: 0 },
    { name: 'leftKnee', x: -0.18, y: -0.52, z: 0.03 }, { name: 'leftAnkle', x: -0.26, y: -0.98, z: 0.05 },
    { name: 'rightKnee', x: 0.18, y: -0.50, z: -0.03 }, { name: 'rightAnkle', x: 0.25, y: -0.98, z: -0.05 },
  ],
  'pose-04': [
    { name: 'topHead', x: 0, y: 1.18, z: 0 }, { name: 'centerHead', x: 0, y: 1.04, z: 0 }, { name: 'centerShoulder', x: 0, y: 0.78, z: 0 },
    { name: 'leftShoulder', x: -0.22, y: 0.76, z: 0 }, { name: 'rightShoulder', x: 0.22, y: 0.76, z: 0 },
    { name: 'leftElbow', x: -0.34, y: 0.78, z: 0 }, { name: 'leftWrist', x: -0.44, y: 1.03, z: 0 },
    { name: 'rightElbow', x: 0.34, y: 0.61, z: 0 }, { name: 'rightWrist', x: 0.29, y: 0.48, z: 0 },
    { name: 'spine', x: 0.02, y: 0.38, z: 0 }, { name: 'root', x: 0.02, y: 0, z: 0 },
    { name: 'leftHip', x: -0.11, y: -0.02, z: 0 }, { name: 'rightHip', x: 0.15, y: -0.02, z: 0 },
    { name: 'leftKnee', x: -0.13, y: -0.5, z: 0 }, { name: 'leftAnkle', x: -0.14, y: -0.98, z: 0 },
    { name: 'rightKnee', x: 0.21, y: -0.51, z: 0.04 }, { name: 'rightAnkle', x: 0.28, y: -0.95, z: 0.05 },
  ],
  'pose-05': [
    { name: 'topHead', x: 0, y: 1.18, z: 0 }, { name: 'centerHead', x: 0, y: 1.04, z: 0 }, { name: 'centerShoulder', x: 0, y: 0.78, z: 0 },
    { name: 'leftShoulder', x: -0.22, y: 0.76, z: 0 }, { name: 'rightShoulder', x: 0.22, y: 0.76, z: 0 },
    { name: 'leftElbow', x: -0.30, y: 0.88, z: 0 }, { name: 'leftWrist', x: -0.08, y: 1.00, z: 0.06 },
    { name: 'rightElbow', x: 0.30, y: 0.88, z: 0 }, { name: 'rightWrist', x: 0.08, y: 1.00, z: 0.06 },
    { name: 'spine', x: 0, y: 0.38, z: 0 }, { name: 'root', x: 0, y: 0, z: 0 },
    { name: 'leftHip', x: -0.13, y: -0.02, z: 0 }, { name: 'rightHip', x: 0.13, y: -0.02, z: 0 },
    { name: 'leftKnee', x: -0.15, y: -0.52, z: 0 }, { name: 'leftAnkle', x: -0.16, y: -1.0, z: 0 },
    { name: 'rightKnee', x: 0.15, y: -0.52, z: 0 }, { name: 'rightAnkle', x: 0.16, y: -1.0, z: 0 },
  ],
  'pose-06': [
    { name: 'topHead', x: 0, y: 1.12, z: 0 }, { name: 'centerHead', x: 0, y: 0.98, z: 0 }, { name: 'centerShoulder', x: 0, y: 0.72, z: 0 },
    { name: 'leftShoulder', x: -0.22, y: 0.7, z: 0 }, { name: 'rightShoulder', x: 0.22, y: 0.7, z: 0 },
    { name: 'leftElbow', x: -0.27, y: 0.77, z: 0 }, { name: 'leftWrist', x: -0.1, y: 0.91, z: 0.04 },
    { name: 'rightElbow', x: 0.30, y: 0.48, z: 0 }, { name: 'rightWrist', x: 0.14, y: 0.43, z: 0.03 },
    { name: 'spine', x: 0, y: 0.33, z: 0 }, { name: 'root', x: 0, y: 0, z: 0 },
    { name: 'leftHip', x: -0.14, y: -0.02, z: 0 }, { name: 'rightHip', x: 0.14, y: -0.02, z: 0 },
    { name: 'leftKnee', x: -0.30, y: -0.28, z: 0.17 }, { name: 'leftAnkle', x: -0.48, y: -0.32, z: 0.30 },
    { name: 'rightKnee', x: 0.30, y: -0.28, z: 0.17 }, { name: 'rightAnkle', x: 0.49, y: -0.33, z: 0.30 },
  ],
};
const STICKERS = ['♡', '✦', '୨୧', '૮₍ ˶ᵔ ᵕ ᵔ˶ ₎ა', '🐰', '🐻', '🌷', '🦋', '🍒', '⭐', '☁️', '🎀', '😽', '💗'];
const COUNTS = [2, 3, 4, 5, 6, 7, 8];

const getFilter = (id: FilterId) => FILTERS.find((item) => item.id === id) || FILTERS[0];
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const timeLabel = () => new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
const formatMixDuration = (start: number, end: number) => { const total = Math.max(0, end - start); return `${Math.floor(total / 60)}:${String(Math.floor(total % 60)).padStart(2, '0')}`; };

function Pill({ label, active, onPress, icon, disabled = false }: { label: string; active?: boolean; onPress: () => void; icon?: React.ReactNode; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!active, disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.pill, active && styles.pillActive, pressed && styles.pressedSurface, disabled && styles.actionDisabled]}>
      {icon ? <View style={styles.pillIconWrap}>{icon}</View> : null}
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
    </Pressable>
  );
}

function SectionHeading({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeading}>
      <Text style={styles.sectionHeadingText}>{title}</Text>
      {action && onAction ? <Pressable accessibilityRole="button" onPress={onAction} style={styles.sectionAction}><Text style={styles.link}>{action}</Text><ChevronRight size={14} color={BLUE}/></Pressable> : null}
    </View>
  );
}

function PoseImage({ source, style, opacity = 0.45 }: { source: ImageSourcePropType; style?: any; opacity?: number }) {
  return <Image source={source} resizeMode="contain" style={[style, { opacity }]} />;
}

function PhotoTile({ photo, filter, sticker, height = 122 }: { photo: Photo; filter: FilterId; sticker: string; height?: number }) {
  return (
    <View style={[styles.photoTile, { height }]}>
      <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: getFilter(filter).tint }]} />
      {sticker ? <Text style={styles.photoSticker}>{sticker}</Text> : null}
    </View>
  );
}

function TemplateCard({ item, selected, onPress, count = 4, layoutPreset }: { item: (typeof TEMPLATES)[number]; selected: boolean; onPress: () => void; count?: number; layoutPreset?: PhotoLayoutPreset }) {
  const Icon = item.icon;
  const miniCount = Math.min(8, Math.max(1, count));
  const previewPreset = layoutPreset || getDefaultPhotoLayout(miniCount);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.templateCard, { backgroundColor: item.background, borderColor: selected ? BLUE : item.border }, selected && styles.templateSelected]}>
      <View style={[styles.templateMiniStrip, { backgroundColor: item.paper, borderColor: item.border }]}>
        <View style={styles.templateMiniHeader}>
          <Icon size={10} color={item.accent}/>
          <Text style={[styles.templateMiniOverline, { color: item.accent }]} numberOfLines={1}>{item.topLabel}</Text>
        </View>
        <Text style={[styles.templateMiniTitle, { color: item.text }]} numberOfLines={1}>{item.header}</Text>
        <View style={styles.templateCardLayoutPreview}><LayoutPreview count={miniCount} preset={previewPreset} compact color={item.accentSoft} borderColor={item.border}/></View>
        <View style={[styles.templateMiniFooter, { backgroundColor: item.accent }]} />
      </View>
      <Text style={[styles.templateName, { color: item.text }]} numberOfLines={1}>{item.name}</Text>
      <Text style={[styles.templateSubtitle, { color: item.mutedText }]} numberOfLines={1}>{item.subtitle}</Text>
      {selected ? <View style={styles.selectedMark}><Check size={11} color="#FFFFFF" strokeWidth={3}/></View> : null}
    </Pressable>
  );
}

function LayoutPreview({ count, preset, compact = false, color, borderColor }: { count: number; preset: PhotoLayoutPreset; compact?: boolean; color?: string; borderColor?: string }) {
  const grid = getPhotoGrid(count, getTemplate('pink-gingham').slotLayout, preset);
  return (
    <View style={compact ? styles.layoutPreviewCompact : styles.layoutPreview}>
      {grid.rows.map((row, rowIndex) => (
        <View key={`preview-row-${rowIndex}`} style={styles.layoutPreviewRow}>
          {row.slots.map((slot, slotIndex) => (
            <View key={`preview-slot-${rowIndex}-${slotIndex}`} style={[styles.layoutPreviewSlot, { flex: Math.max(0.2, slot.width), backgroundColor: color || '#A8C7F0', borderColor: borderColor || '#78A8E7' }]} />
          ))}
        </View>
      ))}
    </View>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isTabletLayout = windowWidth >= 700;
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<any>(null);
  const stripRef = useRef<any>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const setupCameraRef = useRef<any>(null);
  const [pictureSize, setPictureSize] = useState<string | undefined>(undefined);
  const [facing, setFacing] = useState<Facing>('front');
  const [flash, setFlash] = useState(false);
  const [zoom, setZoom] = useState(0.06);
  const [timer, setTimer] = useState(3);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [captureFlow, setCaptureFlow] = useState<CaptureFlow>('manual');
  const [sequenceActive, setSequenceActive] = useState(false);
  const [sequenceStep, setSequenceStep] = useState(0);
  const [captureHint, setCaptureHint] = useState('');
  const [retakeIndex, setRetakeIndex] = useState<number | null>(null);
  const [reviewIndex, setReviewIndex] = useState(0);
  const cancelSequenceRef = useRef(false);
  const [mode, setMode] = useState<CaptureMode>('strip');
  const [photoCount, setPhotoCount] = useState(4);
  const [layoutPreset, setLayoutPreset] = useState<PhotoLayoutPreset>('four-grid');
  const [frameCaptureSettings, setFrameCaptureSettings] = useState<FrameCaptureSettings[]>([]);
  const [activeSetupFrame, setActiveSetupFrame] = useState(0);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [templateId, setTemplateId] = useState<TemplateId>('boarding-pass');
  const [templateCategory, setTemplateCategory] = useState<TemplateCategory>('all');
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);
  const [filterId, setFilterId] = useState<FilterId>('none');
  const [filterIntensity, setFilterIntensity] = useState(0.78);
  const [sticker, setSticker] = useState('♡');
  const [poseId, setPoseId] = useState('pose-03');
  const [poseEnabled, setPoseEnabled] = useState(true);
  const [poseOpacity, setPoseOpacity] = useState(0.38);
  const [poseMode, setPoseMode] = useState<PoseMode>('solo');
  const [framePoseIds, setFramePoseIds] = useState<string[]>([]);
  const [activePoseFrame, setActivePoseFrame] = useState(0);
  const [faceFxEnabled, setFaceFxEnabled] = useState(false);
  const [customFrame, setCustomFrame] = useState<CustomFrame | null>(null);
  const [faceARReturnScreen, setFaceARReturnScreen] = useState<Screen>('home');
  const [customPose, setCustomPose] = useState<string | null>(null);
  const [customPoseJoints, setCustomPoseJoints] = useState<PoseJoint[] | null>(null);
  const [show3DGuide, setShow3DGuide] = useState(false);
  const [faceEffect, setFaceEffect] = useState('pink-glasses');
  const [faceEffectMode, setFaceEffectMode] = useState<FaceEffectMode>('2d');
  const [faceEffectCategory, setFaceEffectCategory] = useState<FaceEffectCategory>('all');
  const [faceEffectIntensity, setFaceEffectIntensity] = useState(0.85);
  const [faceFavoriteIds, setFaceFavoriteIds] = useState<string[]>([]);
  const [faceFavoritesOnly, setFaceFavoritesOnly] = useState(false);
  const [faceStatus, setFaceStatus] = useState('idle');
  const [faceStatusMessage, setFaceStatusMessage] = useState('');
  const [bodyStatus, setBodyStatus] = useState('idle');
  const faceARRef = useRef<any>(null);
  const bodyARRef = useRef<any>(null);
  const [caption, setCaption] = useState('best memories ♡');
  const [templateHeadline, setTemplateHeadline] = useState('');
  const [printDate, setPrintDate] = useState(timeLabel());
  const [showPrintDate, setShowPrintDate] = useState(true);
  const [showFrameNumbers, setShowFrameNumbers] = useState(true);
  const [busy, setBusy] = useState(false);
  const [savedItems, setSavedItems] = useState<SavedItem[]>([]);
  const [musicMix, setMusicMix] = useState<MusicMixConfig | null>(null);
  const [videoPosterUri, setVideoPosterUri] = useState<string | null>(null);

  const selectedPose = useMemo(() => ALL_POSES.find((pose) => pose.id === poseId) || POSES[2], [poseId]);
  const targetFrameCount = mode === 'single' ? 1 : Math.min(8, customFrame?.slots.length || photoCount);
  const activeFrameIndex = retakeIndex !== null ? retakeIndex : Math.min(photos.length, Math.max(0, targetFrameCount - 1));
  const defaultFrameSettings = (): FrameCaptureSettings => ({ filterId: 'none', filterIntensity: 0.78, faceFxEnabled: false, faceEffect: 'pink-glasses', faceEffectMode: '2d', faceEffectIntensity: 0.85, sticker: '' });
  const getFrameSettings = (index: number) => frameCaptureSettings[index] || defaultFrameSettings();
  const captureFrameIndex = retakeIndex !== null ? retakeIndex : sequenceActive ? Math.max(0, sequenceStep - 1) : Math.min(photos.length, targetFrameCount - 1);
  const cameraFrameSettings = getFrameSettings(captureFrameIndex);
  const setupFrameSettings = getFrameSettings(activeSetupFrame);
  const getFrameAspectRatio = (index: number) => customFrame?.slots[index] ? customFrame.slots[index].width / Math.max(0.0001, customFrame.slots[index].height) : getPhotoFrameAspectRatio(targetFrameCount, layoutPreset, index);
  const updateFrameSettings = (index: number, patch: Partial<FrameCaptureSettings>) => {
    setFrameCaptureSettings((current) => Array.from({ length: targetFrameCount }, (_, itemIndex) => ({ ...defaultFrameSettings(), ...(current[itemIndex] || {}), ...(itemIndex === index ? patch : {}) })));
    if (index === activeSetupFrame) {
      if (patch.filterId !== undefined) setFilterId(patch.filterId);
      if (patch.filterIntensity !== undefined) setFilterIntensity(patch.filterIntensity);
      if (patch.faceFxEnabled !== undefined) setFaceFxEnabled(patch.faceFxEnabled);
      if (patch.faceEffect !== undefined) setFaceEffect(patch.faceEffect);
      if (patch.faceEffectMode !== undefined) setFaceEffectMode(patch.faceEffectMode);
      if (patch.faceEffectIntensity !== undefined) setFaceEffectIntensity(patch.faceEffectIntensity);
      if (patch.sticker !== undefined) setSticker(patch.sticker);
    }
  };
  const activeFramePose = useMemo(() => ALL_POSES.find((pose) => pose.id === (framePoseIds[activeFrameIndex] || poseId)) || selectedPose, [framePoseIds, activeFrameIndex, poseId, selectedPose]);
  const selectedTemplate = useMemo(() => getTemplate(templateId), [templateId]);
  const visibleTemplates = useMemo(() => templateCategory === 'all' ? TEMPLATES : TEMPLATES.filter((template) => template.category === templateCategory), [templateCategory]);
  const activePoseJSON = useMemo(() => JSON.stringify(customPoseJoints || BUILTIN_POSES[activeFramePose.id] || BUILTIN_POSES[poseId] || BUILTIN_POSES['pose-03']), [customPoseJoints, activeFramePose.id, poseId]);
  const visibleFaceEffects = useMemo(() => FACE_EFFECTS.filter((effect) =>
    effect.mode === faceEffectMode &&
    (faceEffectCategory === 'all' || effect.category === faceEffectCategory) &&
    (!faceFavoritesOnly || faceFavoriteIds.includes(effect.id)),
  ), [faceEffectMode, faceEffectCategory, faceFavoritesOnly, faceFavoriteIds]);

  useEffect(() => {
    if (screen !== 'captureSetup') return;
    setFilterId(setupFrameSettings.filterId);
    setFilterIntensity(setupFrameSettings.filterIntensity);
    setFaceFxEnabled(setupFrameSettings.faceFxEnabled);
    setFaceEffect(setupFrameSettings.faceEffect);
    setFaceEffectMode(setupFrameSettings.faceEffectMode);
    setFaceEffectIntensity(setupFrameSettings.faceEffectIntensity);
    setSticker(setupFrameSettings.sticker);
  }, [screen, activeSetupFrame, frameCaptureSettings]);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(HISTORY_KEY);
        if (raw) setSavedItems(JSON.parse(raw));
      } catch (error) {
        console.warn('Tidak dapat membaca riwayat foto:', error);
      }
    })();
  }, []);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem('@posepop/music-mix-v1').then((raw) => {
      if (alive && raw) setMusicMix(JSON.parse(raw));
    }).catch((error) => console.warn('Tidak dapat memuat soundtrack project:', error));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(FACE_FAVORITES_KEY);
        if (stored) setFaceFavoriteIds(JSON.parse(stored));
      } catch (error) {
        console.warn('Tidak dapat membaca Face FX favorites:', error);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem('@posepop/custom-frame-v1');
        if (stored) setCustomFrame(JSON.parse(stored));
      } catch (error) {
        console.warn('Tidak dapat memuat bingkai custom:', error);
      }
    })();
  }, []);

  useEffect(() => {
    if (screen === 'camera' || screen === 'captureSetup') {
      setCameraReady(false);
      if (!cameraPermission?.granted) requestCameraPermission();
    }
  }, [screen, cameraPermission?.granted]);

  useEffect(() => {
    if (photos.length === 0 && selectedPhotoIndex !== 0) setSelectedPhotoIndex(0);
    else if (photos.length > 0 && selectedPhotoIndex >= photos.length) setSelectedPhotoIndex(photos.length - 1);
  }, [photos.length, selectedPhotoIndex]);

  const saveHistory = async (items: SavedItem[]) => {
    setSavedItems(items);
    try { await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(items)); }
    catch (error) { console.warn('Gagal menyimpan riwayat:', error); }
  };

  const openFaceAR = (returnTo: Screen) => {
    setFaceARReturnScreen(returnTo);
    setScreen('faceAR');
  };

  const startPhotoBooth = () => {
    cancelSequenceRef.current = true;
    setPhotos([]);
    setRetakeIndex(null);
    setReviewIndex(0);
    setSequenceActive(false);
    setSequenceStep(0);
    setCountdown(null);
    setCaptureHint('');
    setActivePoseFrame(0);
    setMode('strip');
    const initialCount = Math.min(8, customFrame?.slots.length || 4);
    setPhotoCount(initialCount);
    setLayoutPreset(customFrame ? getDefaultPhotoLayout(initialCount) : getDefaultPhotoLayout(initialCount));
    setFrameCaptureSettings(Array.from({ length: initialCount }, () => defaultFrameSettings()));
    setActiveSetupFrame(0);
    setFramePoseIds(Array.from({ length: initialCount }, () => '')); 
    setScreen('setup');
  };

  const continueToPoseSetup = () => {
    const targetCount = mode === 'single' ? 1 : photoCount;
    setFramePoseIds((current) => Array.from({ length: targetCount }, (_, index) => current[index] || ''));
    setFrameCaptureSettings((current) => Array.from({ length: targetCount }, (_, index) => ({ ...defaultFrameSettings(), ...(current[index] || {}) })));
    setActivePoseFrame(0);
    setScreen('poseSetup');
  };

  const continueToCaptureSetup = () => {
    const targetCount = mode === 'single' ? 1 : photoCount;
    const selected = framePoseIds.slice(0, targetCount);
    if (selected.length < targetCount || selected.some((id) => !id)) {
      Alert.alert('Pose belum lengkap', 'Pilih panduan pose untuk setiap frame terlebih dahulu.');
      return;
    }
    setActiveSetupFrame(0);
    setScreen('captureSetup');
  };

  const resetSession = () => {
    cancelSequenceRef.current = true;
    setPhotos([]);
    setRetakeIndex(null);
    setReviewIndex(0);
    setSequenceActive(false);
    setSequenceStep(0);
    setCountdown(null);
    setCaptureHint('');
    setScreen('home');
  };

  const changeCaptureMode = (nextMode: CaptureMode) => {
    if (nextMode === mode) return;
    const applyMode = () => {
      setPhotos([]);
      setRetakeIndex(null);
      setReviewIndex(0);
      setCaptureHint('');
      setMode(nextMode);
    };
    if (photos.length > 0) {
      Alert.alert('Mulai sesi baru?', 'Mengganti mode foto akan menghapus frame dari sesi yang sedang berjalan. Foto yang sudah disimpan ke Photos tetap aman.', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Ganti mode', style: 'destructive', onPress: applyMode },
      ]);
    } else {
      applyMode();
    }
  };

  const persistPhoto = async (uri: string, prefix: string) => {
    try {
      if (!FileSystem.documentDirectory) return uri;
      const folder = `${FileSystem.documentDirectory}posepop/captures/`;
      await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
      const extension = uri.split('.').pop()?.split('?')[0] || 'jpg';
      const destination = `${folder}${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
      await FileSystem.copyAsync({ from: uri, to: destination });
      return destination;
    } catch (error) {
      console.warn('Foto tidak dapat disalin ke penyimpanan aplikasi; memakai URI cache kamera:', error);
      return uri;
    }
  };

  const waitForCapture = async (milliseconds: number) => {
    const interval = 100;
    let elapsed = 0;
    while (elapsed < milliseconds) {
      if (cancelSequenceRef.current) return false;
      const step = Math.min(interval, milliseconds - elapsed);
      await wait(step);
      elapsed += step;
    }
    return !cancelSequenceRef.current;
  };

  const runCountdown = async (label: string) => {
    if (timer <= 0) {
      setCountdown(null);
      setCaptureHint(label);
      return !cancelSequenceRef.current;
    }
    for (let value = timer; value > 0; value -= 1) {
      if (cancelSequenceRef.current) return false;
      setCaptureHint(label);
      setCountdown(value);
      await wait(1000);
    }
    setCountdown(null);
    return !cancelSequenceRef.current;
  };

  const configureMaximumPictureSize = async () => {
    try {
      const camera = cameraRef.current;
      if (!camera?.getAvailablePictureSizesAsync) return;
      const sizes: string[] = await camera.getAvailablePictureSizesAsync();
      const ranked = sizes.map((size) => {
        const parts = size.split('x').map((value) => Number(value));
        const width = parts[0] || 0;
        const height = parts[1] || 0;
        return { size, area: width * height };
      }).filter((entry) => entry.area > 0).sort((a, b) => b.area - a.area);
      const largest = ranked[0]?.size;
      if (largest) setPictureSize((current) => current === largest ? current : largest);
    } catch (error) {
      // The camera's device default remains active when querying sizes is unsupported.
      console.warn('Tidak dapat memilih picture size maksimum; memakai ukuran default kamera:', error);
    }
  };

  const captureCameraPhoto = async (frameIndex: number): Promise<Photo> => {
    const frameSettings = getFrameSettings(frameIndex);
    const aspectRatio = getFrameAspectRatio(frameIndex);
    if (!cameraReady) throw new Error('Kamera belum siap. Tunggu preview kamera selesai dimuat.');
    let result: any;
    if (frameSettings.faceFxEnabled && isFaceARAvailable) {
      if (!faceARRef.current?.capture) throw new Error('Face FX sedang menyiapkan kamera. Tunggu wajah terdeteksi.');
      result = await faceARRef.current.capture();
    } else {
      if (!cameraRef.current) throw new Error('Kamera belum siap. Tunggu preview kamera selesai dimuat.');
      result = await cameraRef.current.takePictureAsync({
        quality: 1,
        skipProcessing: false,
        exif: true,
        shutterSound: true,
      });
    }
    if (!result?.uri) throw new Error('Kamera tidak mengembalikan file foto.');

    const originalUri = await persistPhoto(result.uri, 'capture-original');
    let processedUri = result.uri;
    try {
      const cropped = await autoCropPhoto(processedUri, aspectRatio);
      if (cropped) processedUri = cropped;
    } catch (cropError) {
      console.warn(`Auto crop frame ${frameIndex + 1} gagal; foto asli dipakai:`, cropError);
    }
    if (frameSettings.filterId !== 'none') {
      try {
        processedUri = (await applyPhotoFilter(processedUri, frameSettings.filterId, frameSettings.filterIntensity)) || processedUri;
      } catch (filterError) {
        console.warn(`Filter frame ${frameIndex + 1} gagal; foto tanpa filter dipakai:`, filterError);
      }
    }
    const storedUri = processedUri === result.uri ? originalUri : await persistPhoto(processedUri, 'capture-final');

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      uri: storedUri,
      originalUri,
      width: result.width,
      height: result.height,
      source: 'camera',
      frameAspectRatio: aspectRatio,
      sticker: frameSettings.sticker,
      filterId: frameSettings.filterId,
      filterIntensity: frameSettings.filterIntensity,
    };
  };

  const cancelCaptureSequence = () => {
    cancelSequenceRef.current = true;
    setCountdown(null);
    setCaptureHint('Menghentikan sesi pemotretan…');
  };

  const takePhoto = async () => {
    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) return Alert.alert('Izin kamera diperlukan', 'Aktifkan akses kamera melalui Settings iPhone.');
    }
    const useFaceARCapture = cameraFrameSettings.faceFxEnabled && isFaceARAvailable;
    if (!cameraReady || (useFaceARCapture ? !faceARRef.current : !cameraRef.current) || busy) {
      if (!cameraReady) Alert.alert('Kamera sedang disiapkan', cameraFrameSettings.faceFxEnabled ? 'Tunggu Face FX mendeteksi wajah, lalu coba lagi.' : 'Tunggu preview kamera siap, lalu coba lagi.');
      return;
    }

    setBusy(true);
    cancelSequenceRef.current = false;
    try {
      // Automatic photo booth: sequential individual still captures, with the selected
      // countdown repeated before every frame. This avoids unsupported simultaneous burst calls.
      if (mode === 'strip' && captureFlow === 'automatic' && retakeIndex === null) {
        setSequenceActive(true);
        let workingPhotos = [...photos].slice(0, targetFrameCount);
        const firstFrame = workingPhotos.length;
        if (firstFrame >= targetFrameCount) {
          setReviewIndex(0);
          setScreen('review');
          return;
        }
        for (let index = firstFrame; index < targetFrameCount; index += 1) {
          setSequenceStep(index + 1);
          const keepGoing = await runCountdown(`Bersiap untuk foto ${index + 1} dari ${targetFrameCount}`);
          if (!keepGoing || cancelSequenceRef.current) break;
          await waitForCapture(getFrameSettings(index).faceFxEnabled ? 1400 : 400);
          const photo = await captureCameraPhoto(index);
          workingPhotos = [...workingPhotos, photo];
          setPhotos(workingPhotos);
          setCaptureHint(`Foto ${index + 1} dari ${targetFrameCount} tersimpan`);
          if (index < targetFrameCount - 1) {
            const nextReady = await waitForCapture(950);
            if (!nextReady) break;
          }
        }
        if (workingPhotos.length >= targetFrameCount) {
          setReviewIndex(0);
          setScreen('review');
        } else if (cancelSequenceRef.current) {
          setCaptureHint('Sesi dihentikan. Foto yang sudah diambil tetap tersimpan.');
        }
        return;
      }

      // Manual strip, single-photo capture, or one-frame retake.
      const frameIndex = retakeIndex !== null ? retakeIndex : Math.min(photos.length, targetFrameCount - 1);
      const keepGoing = await runCountdown(retakeIndex !== null ? `Ulangi foto ${retakeIndex + 1}` : `Bersiap untuk foto ${frameIndex + 1} dari ${targetFrameCount}`);
      if (!keepGoing || cancelSequenceRef.current) return;
      const photo = await captureCameraPhoto(frameIndex);

      if (retakeIndex !== null) {
        const updated = [...photos];
        updated[retakeIndex] = photo;
        setPhotos(updated);
        setReviewIndex(retakeIndex);
        setRetakeIndex(null);
        setScreen('review');
        return;
      }

      const updated = mode === 'single' ? [photo] : [...photos, photo].slice(0, targetFrameCount);
      setPhotos(updated);
      if (mode === 'single' || updated.length >= targetFrameCount) {
        setReviewIndex(0);
        setScreen('review');
      } else {
        setCaptureHint(`Foto ${updated.length} dari ${targetFrameCount} selesai. Lanjutkan saat siap.`);
      }
    } catch (error: any) {
      Alert.alert('Foto gagal diambil', error?.message || 'Coba ambil foto sekali lagi.');
    } finally {
      setCountdown(null);
      setSequenceActive(false);
      setSequenceStep(0);
      setBusy(false);
    }
  };

  const retakePhoto = (index: number) => {
    setCameraReady(false);
    setRetakeIndex(index);
    setCaptureHint(`Ulangi frame ${index + 1}`);
    setScreen('camera');
  };

  const removePhoto = (index: number) => {
    const updated = photos.filter((_, photoIndex) => photoIndex !== index);
    setPhotos(updated);
    setReviewIndex(Math.max(0, Math.min(index, updated.length - 1)));
    if (updated.length === 0) setScreen('camera');
  };

  const continueToDesign = () => {
    setRetakeIndex(null);
    setScreen('result');
  };

  const updateSelectedPhoto = (patch: Partial<Photo>) => {
    setPhotos((current) => current.map((photo, index) => index === selectedPhotoIndex ? { ...photo, ...patch } : photo));
  };

  const changeLayoutPreset = async (nextPreset: PhotoLayoutPreset) => {
    if (nextPreset === layoutPreset || customFrame || busy) return;
    setBusy(true);
    try {
      const originals = photos;
      const transformed: Photo[] = [];
      for (let index = 0; index < originals.length; index += 1) {
        const photo = originals[index];
        const sourceUri = photo.originalUri || photo.uri;
        const aspectRatio = getPhotoFrameAspectRatio(targetFrameCount, nextPreset, index);
        let nextUri = sourceUri;
        try { nextUri = (await autoCropPhoto(sourceUri, aspectRatio)) || sourceUri; }
        catch (error) { console.warn(`Auto crop layout baru untuk frame ${index + 1} gagal:`, error); }
        const filter = photo.filterId || 'none';
        if (filter !== 'none') {
          try { nextUri = (await applyPhotoFilter(nextUri, filter, photo.filterIntensity ?? 0.78)) || nextUri; }
          catch (error) { console.warn(`Filter ulang frame ${index + 1} gagal:`, error); }
        }
        const storedUri = await persistPhoto(nextUri, 'layout-recrop');
        transformed.push({ ...photo, uri: storedUri, frameAspectRatio: aspectRatio, fitMode: 'cover' });
      }
      setPhotos(transformed);
      setLayoutPreset(nextPreset);
    } catch (error: any) {
      Alert.alert('Layout tidak dapat diubah', error?.message || 'Gunakan layout sebelumnya atau coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const replaceSelectedPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: false, quality: 1 });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const asset = result.assets[0];
      const storedUri = await persistPhoto(asset.uri, 'template-edit');
      setPhotos((current) => current.map((photo, index) => index === selectedPhotoIndex ? {
        ...photo,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        uri: storedUri,
        width: asset.width,
        height: asset.height,
        source: 'library',
        cropZoom: 1,
        cropX: 0,
        cropY: 0,
        fitMode: 'cover',
      } : photo));
    } catch (error: any) {
      Alert.alert('Tidak dapat mengganti foto', error?.message || 'Coba pilih foto lain.');
    }
  };

  const adjustSelectedPhoto = (direction: 'zoomIn' | 'zoomOut' | 'left' | 'right' | 'up' | 'down' | 'reset' | 'fit' | 'fill') => {
    const current = photos[selectedPhotoIndex];
    if (!current) return;
    const zoom = current.cropZoom || 1;
    const x = current.cropX || 0;
    const y = current.cropY || 0;
    if (direction === 'zoomIn') updateSelectedPhoto({ cropZoom: Math.min(2.2, Math.round((zoom + 0.1) * 100) / 100) });
    if (direction === 'zoomOut') updateSelectedPhoto({ cropZoom: Math.max(1, Math.round((zoom - 0.1) * 100) / 100) });
    if (direction === 'left') updateSelectedPhoto({ cropX: Math.max(-42, x - 10) });
    if (direction === 'right') updateSelectedPhoto({ cropX: Math.min(42, x + 10) });
    if (direction === 'up') updateSelectedPhoto({ cropY: Math.max(-42, y - 10) });
    if (direction === 'down') updateSelectedPhoto({ cropY: Math.min(42, y + 10) });
    if (direction === 'reset') updateSelectedPhoto({ cropZoom: 1, cropX: 0, cropY: 0, fitMode: 'cover' });
    if (direction === 'fit') updateSelectedPhoto({ fitMode: 'contain' });
    if (direction === 'fill') updateSelectedPhoto({ fitMode: 'cover' });
  };

  const choosePhotos = async () => {
    try {
      const required = targetFrameCount;
      const remaining = Math.max(1, required - photos.length);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: remaining > 1,
        selectionLimit: remaining,
        quality: 1,
      });
      if (result.canceled || !result.assets?.length) return;
      const incoming: Photo[] = [];
      for (let index = 0; index < result.assets.length; index += 1) {
        const asset = result.assets[index];
        const storedUri = await persistPhoto(asset.uri, 'library');
        incoming.push({
          id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
          uri: storedUri,
          width: asset.width,
          height: asset.height,
          source: 'library',
        });
      }
      const updated = (mode === 'single' ? incoming.slice(0, 1) : [...photos, ...incoming].slice(0, photoCount));
      setPhotos(updated);
      if (mode === 'single' || updated.length >= required) {
        setReviewIndex(0);
        setScreen('review');
      }
    } catch (error: any) {
      Alert.alert('Galeri tidak bisa dibuka', error?.message || 'Periksa izin Photos pada Settings iPhone.');
    }
  };
  const importCustomFrame = async () => {
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 1,
      });
      if (picked.canceled || !picked.assets?.[0]?.uri) return;
      const asset = picked.assets[0];
      const scanned = await analyzeTemplate(asset.uri);
      if (!scanned.slots?.length) throw new Error('Tidak ditemukan area frame. Gunakan file PNG transparan atau JPG dengan area foto putih polos yang tertutup.');
      const storedUri = await persistPhoto(scanned.frameUri, 'custom-frame');
      const next: CustomFrame = {
        uri: storedUri,
        width: scanned.width,
        height: scanned.height,
        slots: scanned.slots.slice(0, 8),
        name: asset.fileName || 'My custom frame',
      };
      setCustomFrame(next);
      setMode('strip');
      setPhotoCount(next.slots.length);
      setLayoutPreset(getDefaultPhotoLayout(next.slots.length));
      setFrameCaptureSettings(Array.from({ length: next.slots.length }, () => defaultFrameSettings()));
      setFramePoseIds(Array.from({ length: next.slots.length }, () => ''));
      setActivePoseFrame(0);
      setActiveSetupFrame(0);
      setPhotos((current) => current.slice(0, next.slots.length));
      await AsyncStorage.setItem('@posepop/custom-frame-v1', JSON.stringify(next));
      Alert.alert('Bingkai berhasil dianalisis ✨', `Ditemukan ${next.slots.length} frame foto. Foto nanti akan diletakkan di belakang desain bingkai.`);
    } catch (error: any) {
      Alert.alert('Tidak dapat mendeteksi frame', error?.message || 'Coba gunakan PNG dengan bagian foto transparan. Deteksi otomatis tersedia pada build native PosePop terbaru.');
    }
  };

  const chooseCustomPose = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const uri = result.assets[0].uri;
      setCustomPose(uri);
      setPoseEnabled(true);
      if (isPosePopNativeAvailable) {
        try {
          const analysis = await analyzePoseImage(uri);
          setCustomPoseJoints(analysis.joints);
          Alert.alert('Pose 3D berhasil dibuat ✨', `${analysis.joints.length} titik sendi terdeteksi. Model mannequin 3D siap diputar.`);
        } catch (analysisError: any) {
          setCustomPoseJoints(null);
          Alert.alert('Analisis pose belum berhasil', analysisError?.message || 'Gunakan foto seluruh tubuh dengan pencahayaan baik. Gambar tetap bisa dipakai sebagai overlay 2D.');
        }
      } else {
        setCustomPoseJoints(null);
        Alert.alert('Mode 3D membutuhkan build native', 'Gambar pose sudah dipilih. Untuk mengubah foto menjadi estimasi pose 3D, instal build iOS khusus PosePop. Di Expo Go, gambar tetap tersedia sebagai panduan 2D.');
      }
    } catch (error: any) {
      Alert.alert('Gagal memilih gambar', error?.message || 'Coba lagi.');
    }
  };

  const captureFilteredStrip = async () => {
    // Each photo has already received its own filter during capture. Never apply
    // one session-wide filter to the completed strip a second time.
    return stripRef.current.capture();
  };

  const openVideoStudio = async () => {
    if (!stripRef.current?.capture) {
      Alert.alert('Preview belum siap', 'Tunggu desain selesai dimuat, lalu buka Video Studio kembali.');
      return;
    }
    setBusy(true);
    try {
      const posterUri = await captureFilteredStrip();
      setVideoPosterUri(posterUri);
      setScreen('video');
    } catch (error: any) {
      Alert.alert('Tidak dapat menyiapkan video', error?.message || 'Coba lagi setelah preview photo strip siap.');
    } finally {
      setBusy(false);
    }
  };

  const saveToPhotos = async () => {
    if (!stripRef.current?.capture) return Alert.alert('Belum siap', 'Tunggu preview selesai dimuat, lalu coba lagi.');
    setBusy(true);
    try {
      const permission = await MediaLibrary.requestPermissionsAsync(true);
      if (!permission.granted) {
        Alert.alert('Izin Photos diperlukan', 'Izinkan PosePop menyimpan hasil ke Photos melalui Settings iPhone.');
        return;
      }
      const uri = await captureFilteredStrip();
      await MediaLibrary.saveToLibraryAsync(uri);
      let historyUri = uri;
      try {
        if (FileSystem.documentDirectory) {
          const folder = `${FileSystem.documentDirectory}posepop/`;
          await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
          const permanentUri = `${folder}posepop-${Date.now()}.jpg`;
          await FileSystem.copyAsync({ from: uri, to: permanentUri });
          historyUri = permanentUri;
        }
      } catch (copyError) {
        console.warn('Riwayat lokal tidak dapat disalin; hasil tetap sudah disimpan ke Photos:', copyError);
      }
      const item: SavedItem = { id: `${Date.now()}`, uri: historyUri, createdAt: new Date().toISOString(), title: mode === 'strip' ? `${photoCount} Photo Strip` : 'Single Photo' };
      await saveHistory([item, ...savedItems].slice(0, 30));
      Alert.alert('Berhasil disimpan! ♡', 'Hasil foto sudah disimpan ke Photos di iPhone.');
    } catch (error: any) {
      Alert.alert('Gagal menyimpan foto', error?.message || 'Coba lagi dan pastikan izin Photos aktif.');
    } finally {
      setBusy(false);
    }
  };

  const shareResult = async () => {
    if (!stripRef.current?.capture) return;
    setBusy(true);
    try {
      const uri = await captureFilteredStrip();
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', dialogTitle: 'Bagikan hasil PosePop' });
      else Alert.alert('Bagikan tidak tersedia', 'Simpan hasil ke Photos terlebih dahulu.');
    } catch (error: any) {
      Alert.alert('Tidak dapat membagikan foto', error?.message || 'Coba lagi.');
    } finally { setBusy(false); }
  };

  const updateCount = (value: number) => {
    if (photos.length > 0) {
      Alert.alert('Mulai sesi baru?', 'Mengubah jumlah foto akan menghapus foto pada sesi yang sedang berlangsung.', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Mulai baru', onPress: () => { setPhotos([]); setRetakeIndex(null); setReviewIndex(0); setPhotoCount(value); setLayoutPreset(getDefaultPhotoLayout(value)); setFrameCaptureSettings(Array.from({ length: value }, () => defaultFrameSettings())); setFramePoseIds(Array.from({ length: value }, () => '')); } },
      ]);
    } else { setPhotoCount(value); setLayoutPreset(getDefaultPhotoLayout(value)); setFrameCaptureSettings(Array.from({ length: value }, () => defaultFrameSettings())); setFramePoseIds(Array.from({ length: value }, () => '')); }
  };

  const renderPoseOverlay = () => {
    if (!poseEnabled) return null;
    if (show3DGuide && NativePose3DView && isPosePopNativeAvailable && activeFramePose.id.startsWith('pose-')) {
      return <View pointerEvents="box-none" style={styles.camera3DGuideWrap}><NativePose3DView style={[styles.camera3DGuide, { opacity: poseOpacity + 0.4 }]} poseJSON={activePoseJSON} /></View>;
    }
    if (customPose) {
      return <Image source={{ uri: customPose }} resizeMode="contain" pointerEvents="none" style={[styles.customGuide, { opacity: poseOpacity }]} />;
    }
    const isGroupPose = activeFramePose.id.startsWith('duo-') || activeFramePose.id.startsWith('trio-');
    return <PoseImage source={activeFramePose.source} opacity={poseOpacity} style={isGroupPose ? styles.groupGuide : styles.singleGuide} />;
  };

  const renderHome = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.pageContent, isTabletLayout && styles.homeTabletContent]}>
      <View style={styles.homeHeader}>
        <View style={styles.brandBlock}>
          <View style={styles.brandMark}><Camera size={22} color="#FFFFFF"/></View>
          <View style={styles.brandCopy}><Text style={styles.brandEyebrow}>YOUR CREATIVE SPACE</Text><Text style={styles.brandTitle}>PosePop <Text style={styles.brandTitleAccent}>Studio</Text></Text></View>
        </View>
        <View style={styles.homeHeaderBadge}><Sparkles size={14} color="#E2A5C4"/><Text style={styles.homeHeaderBadgeText}>PHOTO BOOTH</Text></View>
      </View>

      <View style={[styles.homeHero, isTabletLayout && styles.homeHeroTablet]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.homeHeroEyebrow}>CREATE YOUR MOMENT</Text>
          <Text style={styles.homeHeroTitle}>Create Photo Booth & Fun Video ✨</Text>
          <Text style={styles.homeHeroText}>Atur pose, tambahkan filter lucu, lalu simpan kenangan dalam photo strip dan video.</Text>
          <Pressable style={styles.homeStartButton} onPress={startPhotoBooth}>
            <Camera size={17} color="#FFFFFF"/><Text style={styles.homeStartText}>Mulai Foto Booth</Text><ChevronRight size={17} color="#FFFFFF"/>
          </Pressable>
        </View>
        <View style={styles.homeHeroArt}><View style={styles.homePolaroid}><Images size={52} color="#7E9BC7"/><Heart size={19} color="#E88EB3" fill="#F6C5D8"/></View><View style={styles.homeSparkleOne}><Sparkles size={20} color="#E9A7C4"/></View><View style={styles.homeSparkleTwo}><Star size={16} color="#E3B76D"/></View></View>
      </View>

      <View style={styles.homeSectionHeader}><Text style={styles.homeSectionTitle}>Studio Tools</Text><Text style={styles.homeSectionHint}>Pilih alat kreatif</Text></View>
      <View style={styles.homeToolGrid}>
        {[
          { title: 'Template Studio', note: 'Bingkai & desain', icon: LayoutGrid, action: () => setScreen('templates') },
          { title: 'Music Editor', note: 'Soundtrack video', icon: Music2, action: () => setScreen('music') },
          { title: 'Video Editor', note: 'Slideshow & export', icon: Film, action: () => photos.length ? setScreen('result') : startPhotoBooth() },
          { title: 'Galeri Proyek', note: 'Foto tersimpan', icon: Images, action: () => setScreen('gallery') },
          { title: 'Pose Library', note: 'Solo, duo, trio', icon: Users, action: () => setScreen('poses') },
          { title: 'Face FX', note: 'Kacamata & karakter', icon: ScanFace, action: () => openFaceAR('home') },
        ].map((item) => {
          const Icon = item.icon;
          return <Pressable key={item.title} style={styles.homeToolCard} onPress={item.action}><View style={styles.homeToolIcon}><Icon size={20} color={BLUE}/></View><Text style={styles.homeToolTitle}>{item.title}</Text><Text style={styles.homeToolNote}>{item.note}</Text></Pressable>;
        })}
      </View>

      <View style={styles.homeSectionHeader}><Text style={styles.homeSectionTitle}>Mulai Cepat</Text><Text style={styles.homeSectionHint}>Proyek kreatifmu</Text></View>
      <View style={styles.homeQuickCard}>
        <View style={styles.homeQuickIcon}><ImagePlus size={21} color={BLUE}/></View>
        <View style={{ flex: 1 }}><Text style={styles.homeQuickTitle}>Bingkai buatan sendiri</Text><Text style={styles.homeQuickNote}>Impor PNG/JPG dan deteksi area foto otomatis.</Text></View>
        <Pressable onPress={() => setScreen('templates')}><ChevronRight size={20} color={BLUE}/></Pressable>
      </View>
      <View style={styles.homeQuickCard}>
        <View style={styles.homeQuickIcon}><Users size={21} color={BLUE}/></View>
        <View style={{ flex: 1 }}><Text style={styles.homeQuickTitle}>Pose untuk 1–3 orang</Text><Text style={styles.homeQuickNote}>Pilih referensi yang berbeda untuk setiap frame.</Text></View>
        <Pressable onPress={() => setScreen('poses')}><ChevronRight size={20} color={BLUE}/></Pressable>
      </View>
    </ScrollView>
  );

  const renderSetup = () => {
    const selectedCount = mode === 'single' ? 1 : targetFrameCount;
    const layoutOptions = getPhotoLayoutOptions(selectedCount);
    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pageContent}>
        <View style={styles.wizardHeader}>
          <Pressable onPress={() => setScreen('home')} style={styles.backButton}><ChevronLeft size={21} color={DEEP}/></Pressable>
          <View style={{ flex: 1 }}><Text style={styles.pageTitle}>Mulai Photo Booth</Text><Text style={styles.pageSubtitle}>Langkah 1 · Pilih mode, jumlah foto, dan desain bingkai.</Text></View>
        </View>
        <View style={styles.wizardProgress}><View style={styles.wizardProgressActive}/><View style={styles.wizardProgressInactive}/><View style={styles.wizardProgressInactive}/></View>

        <View style={styles.countPanel}>
          <Text style={styles.panelHeading}>Pilih mode foto</Text>
          <View style={styles.modeRow}>
            <Pill label="Single Photo" icon={<Camera size={15} color={mode === 'single' ? BLUE : MUTED}/>} active={mode === 'single'} onPress={() => { setMode('single'); setLayoutPreset('single'); setFrameCaptureSettings([defaultFrameSettings()]); }}/>
            <Pill label="Photo Strip" icon={<Film size={15} color={mode === 'strip' ? BLUE : MUTED}/>} active={mode === 'strip'} onPress={() => { setMode('strip'); setLayoutPreset(getDefaultPhotoLayout(photoCount)); setFrameCaptureSettings(Array.from({ length: photoCount }, () => defaultFrameSettings())); }}/>
          </View>
          {mode === 'strip' ? <>
            <View style={[styles.rowBetween, { marginTop: 14 }]}><Text style={styles.panelHeading}>Jumlah foto</Text><Text style={styles.countHintBadge}>{customFrame ? customFrame.slots.length : photoCount} FRAME</Text></View>
            {customFrame ? (
              <View style={styles.homeQuickCard}>
                <View style={styles.homeQuickIcon}><Layers size={19} color={BLUE}/></View>
                <View style={{ flex: 1 }}><Text style={styles.homeQuickTitle}>Bingkai custom terpilih</Text><Text style={styles.homeQuickNote}>{customFrame.slots.length} area foto · {customFrame.name}</Text></View>
                <Pressable onPress={() => { setCustomFrame(null); AsyncStorage.removeItem('@posepop/custom-frame-v1').catch(() => {}); setPhotoCount(4); setLayoutPreset(getDefaultPhotoLayout(4)); setFrameCaptureSettings(Array.from({ length: 4 }, () => defaultFrameSettings())); }}><Text style={styles.link}>Ganti</Text></Pressable>
              </View>
            ) : <View style={styles.countRow}>{COUNTS.map((count) => <Pressable key={count} accessibilityRole="button" accessibilityState={{ selected: photoCount === count }} style={[styles.countButton, photoCount === count && styles.countButtonActive]} onPress={() => updateCount(count)}><Text style={[styles.countNumber, photoCount === count && styles.countNumberActive]}>{count}</Text><Text style={[styles.countCaption, photoCount === count && styles.countNumberActive]}>foto</Text></Pressable>)}</View>}
          </> : <Text style={styles.helpCaption}>Satu foto dengan satu bingkai dan satu panduan pose.</Text>}
        </View>

        {mode === 'strip' ? <>
          <View style={styles.countPanel}>
            <View style={styles.rowBetween}><Text style={styles.panelHeading}>Pilih desain bingkai</Text><Text style={styles.countHintBadge}>{customFrame ? 'CUSTOM' : `${selectedCount} SLOT`}</Text></View>
            <Pressable style={styles.customFrameImportButton} onPress={importCustomFrame}>
              <View style={styles.homeQuickIcon}><ImagePlus size={20} color={BLUE}/></View>
              <View style={{ flex: 1 }}><Text style={styles.customFrameImportTitle}>{customFrame ? 'Ganti bingkai sendiri' : 'Impor bingkai sendiri'}</Text><Text style={styles.customFrameImportNote}>PNG/JPG · deteksi slot dan rasio frame otomatis</Text></View>
              <ChevronRight size={18} color={BLUE}/>
            </Pressable>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9, paddingBottom: 4 }}>
              {TEMPLATES.map((template) => <TemplateCard key={template.id} item={template} count={selectedCount} layoutPreset={layoutPreset} selected={!customFrame && templateId === template.id} onPress={() => { setTemplateId(template.id); setCustomFrame(null); AsyncStorage.removeItem('@posepop/custom-frame-v1').catch(() => {}); }}/>) }
            </ScrollView>
          </View>
          <View style={styles.countPanel}>
            <Text style={styles.panelHeading}>Variasi susunan foto</Text>
            <Text style={styles.helpCaption}>Pilih bentuk slot yang paling cocok. Slot foto standar memakai rasio 4:3, bukan kotak 1:1; frame lebar memakai rasio landscape.</Text>
            {customFrame ? <Text style={styles.customFrameImportNote}>Bingkai custom memakai rasio setiap slot yang dideteksi dari file desain.</Text> : <View style={styles.layoutOptionRow}>{layoutOptions.map((option) => <Pressable key={option.id} onPress={() => setLayoutPreset(option.id)} style={[styles.layoutOptionCard, layoutPreset === option.id && styles.layoutOptionCardActive]}><LayoutPreview count={selectedCount} preset={option.id}/><Text style={[styles.layoutOptionText, layoutPreset === option.id && { color: BLUE }]}>{option.label}</Text></Pressable>)}</View>}
          </View>
        </> : <View style={styles.countPanel}>
          <Text style={styles.panelHeading}>Bingkai untuk satu foto</Text>
          <Pressable style={styles.customFrameImportButton} onPress={importCustomFrame}>
            <View style={styles.homeQuickIcon}><ImagePlus size={20} color={BLUE}/></View>
            <View style={{ flex: 1 }}><Text style={styles.customFrameImportTitle}>Impor bingkai sendiri</Text><Text style={styles.customFrameImportNote}>PNG/JPG · satu area foto atau lebih</Text></View>
            <ChevronRight size={18} color={BLUE}/>
          </Pressable>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9 }}>{TEMPLATES.map((template) => <TemplateCard key={template.id} item={template} count={1} layoutPreset="single" selected={!customFrame && templateId === template.id} onPress={() => { setTemplateId(template.id); setCustomFrame(null); }}/>)}</ScrollView>
        </View>}

        <View style={styles.infoNote}><Layers size={18} color={BLUE}/><Text style={styles.infoNoteText}>Setelah memilih bingkai, kamu memilih pose untuk setiap frame, lalu mengatur preview kamera, filter warna, dan aksesori secara terpisah untuk tiap foto.</Text></View>
        <Pressable style={styles.primaryButton} onPress={continueToPoseSetup}><Text style={styles.primaryButtonText}>Lanjut pilih pose</Text><ChevronRight size={17} color="#FFFFFF"/></Pressable>
      </ScrollView>
    );
  };

  const renderPoseSetup = () => {
    const targetCount = mode === 'single' ? 1 : photoCount;
    const selectedId = framePoseIds[activePoseFrame] || '';
    const options = poseMode === 'solo' ? POSES : poseMode === 'duo' ? DUO_POSES : TRIO_POSES;
    const selectedOption = options.find((pose) => pose.id === selectedId);
    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pageContent}>
        <View style={styles.wizardHeader}>
          <Pressable onPress={() => setScreen('setup')} style={styles.backButton}><ChevronLeft size={21} color={DEEP}/></Pressable>
          <View style={{ flex: 1 }}><Text style={styles.pageTitle}>Pilih Pose Tiap Frame</Text><Text style={styles.pageSubtitle}>Langkah 2 dari 3 · Referensi setiap foto dapat berbeda.</Text></View>
          <Text style={styles.countHintBadge}>{activePoseFrame + 1}/{targetCount}</Text>
        </View>
        <View style={styles.wizardProgress}><View style={styles.wizardProgressActive}/><View style={styles.wizardProgressActive}/><View style={styles.wizardProgressInactive}/></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.poseFrameTabs}>
          {Array.from({ length: targetCount }).map((_, index) => {
            const poseIdForFrame = framePoseIds[index];
            const pose = ALL_POSES.find((item) => item.id === poseIdForFrame);
            return <Pressable key={index} onPress={() => {
              setActivePoseFrame(index);
              if (poseIdForFrame?.startsWith('duo-')) setPoseMode('duo');
              else if (poseIdForFrame?.startsWith('trio-')) setPoseMode('trio');
              else setPoseMode('solo');
            }} style={[styles.poseFrameTab, activePoseFrame === index && styles.poseFrameTabActive]}><Text style={[styles.poseFrameTabTitle, activePoseFrame === index && styles.poseFrameTabTitleActive]}>FRAME {index + 1}</Text><Text style={styles.poseFrameTabSub}>{pose?.name || 'Belum dipilih'}</Text></Pressable>;
          })}
        </ScrollView>
        <View style={styles.modeRow}>
          <Pill label="Solo · 1 orang" icon={<PersonStanding size={14} color={poseMode === 'solo' ? BLUE : MUTED}/>} active={poseMode === 'solo'} onPress={() => setPoseMode('solo')}/>
          <Pill label="Duo · 2 orang" icon={<Users size={14} color={poseMode === 'duo' ? BLUE : MUTED}/>} active={poseMode === 'duo'} onPress={() => setPoseMode('duo')}/>
          <Pill label="Trio · 3 orang" icon={<Users size={14} color={poseMode === 'trio' ? BLUE : MUTED}/>} active={poseMode === 'trio'} onPress={() => setPoseMode('trio')}/>
        </View>
        <View style={styles.groupPosePreview}>
          {selectedOption ? <Image source={selectedOption.source} resizeMode="contain" style={styles.groupPosePreviewImage}/> : null}
          <View style={{ flex: 1 }}><Text style={styles.groupPosePreviewName}>{selectedOption?.name || 'Pilih pose'}</Text><Text style={styles.groupPosePreviewHint}>{selectedOption?.hint || 'Pilih satu referensi pose.'}</Text></View>
        </View>
        <View style={styles.groupPoseGrid}>
          {options.map((pose) => {
            const active = selectedId === pose.id;
            return <Pressable key={pose.id} onPress={() => {
              setFramePoseIds((current) => { const next = Array.from({ length: targetCount }, (_, index) => current[index] || 'pose-03'); next[activePoseFrame] = pose.id; return next; });
              setPoseId(pose.id);
              setCustomPose(null);
              setCustomPoseJoints(null);
              setPoseEnabled(true);
            }} style={[styles.groupPoseCard, active && styles.groupPoseCardActive]}><Image source={pose.source} resizeMode="contain" style={styles.groupPoseThumb}/><Text style={[styles.groupPoseName, active && { color: BLUE }]} numberOfLines={1}>{pose.name}</Text><Text style={styles.groupPoseHint} numberOfLines={2}>{pose.hint}</Text>{active ? <View style={styles.selectedMark}><Check size={11} color="#FFFFFF"/></View> : null}</Pressable>;
          })}
        </View>
        <View style={styles.wizardActionRow}>
          <Pressable style={styles.secondaryWideButton} onPress={() => { if (activePoseFrame > 0) setActivePoseFrame(activePoseFrame - 1); else setScreen('setup'); }}><Text style={styles.secondaryWideText}>Kembali</Text></Pressable>
          <Pressable style={[styles.primaryButton, { flex: 1 }]} onPress={() => { if (activePoseFrame < targetCount - 1) setActivePoseFrame(activePoseFrame + 1); else continueToCaptureSetup(); }}><Text style={styles.primaryButtonText}>{activePoseFrame < targetCount - 1 ? 'Pose frame berikutnya' : 'Lanjut pengaturan'}</Text><ChevronRight size={17} color="#FFFFFF"/></Pressable>
        </View>
      </ScrollView>
    );
  };

  const renderCaptureSetup = () => {
    const frameCount = targetFrameCount;
    const currentPose = ALL_POSES.find((pose) => pose.id === framePoseIds[activeSetupFrame]);
    const aspectRatio = getFrameAspectRatio(activeSetupFrame);
    const previewUsesFaceAR = setupFrameSettings.faceFxEnabled && NativeFaceARView && isFaceARAvailable;
    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pageContent}>
        <View style={styles.wizardHeader}>
          <Pressable onPress={() => setScreen('poseSetup')} style={styles.backButton}><ChevronLeft size={21} color={DEEP}/></Pressable>
          <View style={{ flex: 1 }}><Text style={styles.pageTitle}>Atur Sesi Pemotretan</Text><Text style={styles.pageSubtitle}>Preview kamera, filter, dan aksesori bisa berbeda di setiap frame.</Text></View>
        </View>
        <View style={styles.wizardProgress}><View style={styles.wizardProgressActive}/><View style={styles.wizardProgressActive}/><View style={styles.wizardProgressActive}/></View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.poseFrameTabs}>
          {Array.from({ length: frameCount }).map((_, index) => {
            const frameSettings = getFrameSettings(index);
            const pose = ALL_POSES.find((item) => item.id === framePoseIds[index]);
            return <Pressable key={index} onPress={() => setActiveSetupFrame(index)} style={[styles.poseFrameTab, activeSetupFrame === index && styles.poseFrameTabActive]}>
              <Text style={[styles.poseFrameTabTitle, activeSetupFrame === index && styles.poseFrameTabTitleActive]}>FRAME {index + 1}</Text>
              <Text style={styles.poseFrameTabSub} numberOfLines={1}>{pose?.name || 'Pose belum dipilih'}</Text>
              <Text style={styles.poseFrameTabSub} numberOfLines={1}>{getFilter(frameSettings.filterId).name} · {frameSettings.faceFxEnabled ? frameSettings.faceEffect : 'No AR'}</Text>
            </Pressable>;
          })}
        </ScrollView>

        <View style={styles.captureSetupPreview}>
          {previewUsesFaceAR ? (
            <NativeFaceARView
              ref={faceARRef}
              style={StyleSheet.absoluteFill}
              effect={setupFrameSettings.faceEffect}
              effectMode={setupFrameSettings.faceEffectMode}
              intensity={setupFrameSettings.faceEffectIntensity}
              isActive={screen === 'captureSetup'}
              onStatusChanged={(event: any) => {
                const status = event?.nativeEvent?.status || 'starting';
                setFaceStatus(status);
                setFaceStatusMessage(event?.nativeEvent?.message || '');
                setCameraReady(status === 'tracking');
              }}
            />
          ) : cameraPermission?.granted ? (
            <CameraView ref={setupCameraRef} style={StyleSheet.absoluteFill} facing={facing} flash={flash ? 'on' : 'off'} zoom={zoom} onCameraReady={() => setCameraReady(true)} onMountError={(event) => Alert.alert('Preview kamera tidak tersedia', event.message)}/>
          ) : (
            <View style={styles.permissionBox}><Camera size={28} color={BLUE}/><Text style={styles.permissionTitle}>Izin kamera diperlukan</Text><Pressable onPress={requestCameraPermission} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Aktifkan kamera</Text></Pressable></View>
          )}
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: getFilter(setupFrameSettings.filterId).tint }]}/>
          <View pointerEvents="none" style={styles.cropGuideOverlay}><View style={[styles.captureSetupCropGuide, { aspectRatio }]}/></View>
          <View style={styles.captureSetupPreviewTop}><Text style={styles.captureSetupPreviewBadge}>PREVIEW FRAME {activeSetupFrame + 1} / {frameCount}</Text><Text style={styles.captureSetupPreviewBadge}>{aspectRatio.toFixed(2)} : 1</Text></View>
          {currentPose ? <View pointerEvents="none" style={styles.captureSetupPoseLabel}><Text style={styles.captureSetupPoseText}>{currentPose.name} · {currentPose.hint}</Text></View> : null}
          {setupFrameSettings.faceFxEnabled && !isFaceARAvailable ? <View style={styles.captureSetupNativeNote}><Text style={styles.captureSetupNativeNoteText}>Aksesori AR live membutuhkan build native iOS PosePop yang memuat Face Tracking.</Text></View> : null}
        </View>

        <View style={styles.countPanel}>
          <View style={styles.rowBetween}><Text style={styles.panelHeading}>Mode pemotretan</Text><Text style={styles.countHintBadge}>{captureFlow === 'automatic' ? 'AUTO STRIP' : 'MANUAL'}</Text></View>
          <View style={styles.modeRow}><Pill label="Auto Strip" icon={<Play size={14} color={captureFlow === 'automatic' ? BLUE : MUTED}/>} active={captureFlow === 'automatic'} onPress={() => setCaptureFlow('automatic')}/><Pill label="Manual" icon={<Camera size={14} color={captureFlow === 'manual' ? BLUE : MUTED}/>} active={captureFlow === 'manual'} onPress={() => setCaptureFlow('manual')}/></View>
          <Text style={styles.editorFieldLabel}>Timer hitung mundur</Text>
          <View style={styles.intensityChoices}>{[0, 3, 5, 10].map((value) => <Pressable key={value} onPress={() => setTimer(value)} style={[styles.intensityChoice, timer === value && styles.intensityChoiceActive]}><Text style={[styles.intensityChoiceText, timer === value && { color: BLUE }]}>{value === 0 ? 'OFF' : `${value}s`}</Text></Pressable>)}</View>
        </View>

        <View style={styles.countPanel}>
          <View style={styles.rowBetween}><Text style={styles.panelHeading}>Filter warna · Frame {activeSetupFrame + 1}</Text><Text style={styles.countHintBadge}>{getFilter(setupFrameSettings.filterId).name}</Text></View>
          <View style={styles.filterSetupGrid}>{FILTERS.map((filter) => { const Icon = filter.icon; return <Pressable key={filter.id} onPress={() => updateFrameSettings(activeSetupFrame, { filterId: filter.id })} style={[styles.filterSetupCard, setupFrameSettings.filterId === filter.id && styles.filterSetupCardActive]}><Icon size={18} color={setupFrameSettings.filterId === filter.id ? BLUE : MUTED}/><Text style={[styles.filterSetupText, setupFrameSettings.filterId === filter.id && { color: BLUE }]}>{filter.name}</Text></Pressable>; })}</View>
        </View>

        <View style={styles.countPanel}>
          <View style={styles.rowBetween}><Text style={styles.panelHeading}>Aksesori wajah · Frame {activeSetupFrame + 1}</Text><Pill label={setupFrameSettings.faceFxEnabled ? 'AKTIF' : 'NONAKTIF'} active={setupFrameSettings.faceFxEnabled} onPress={() => updateFrameSettings(activeSetupFrame, { faceFxEnabled: !setupFrameSettings.faceFxEnabled })}/></View>
          <View style={styles.faceQuickGrid}>
            <Pressable onPress={() => updateFrameSettings(activeSetupFrame, { faceFxEnabled: false })} style={[styles.faceQuickChip, !setupFrameSettings.faceFxEnabled && styles.faceQuickChipActive]}><X size={15} color={!setupFrameSettings.faceFxEnabled ? BLUE : MUTED}/><Text style={[styles.faceQuickChipText, !setupFrameSettings.faceFxEnabled && { color: BLUE }]}>Tanpa aksesori</Text></Pressable>
            {FACE_EFFECTS.filter((item) => item.mode === '2d').map((effect) => { const Icon = effect.icon; const active = setupFrameSettings.faceFxEnabled && setupFrameSettings.faceEffect === effect.id; return <Pressable key={effect.id} onPress={() => { updateFrameSettings(activeSetupFrame, { faceFxEnabled: true, faceEffect: effect.id, faceEffectMode: '2d' }); setFacing('front'); }} style={[styles.faceQuickChip, active && styles.faceQuickChipActive]}><Icon size={16} color={active ? BLUE : MUTED}/><Text style={[styles.faceQuickChipText, active && { color: BLUE }]}>{effect.name}</Text></Pressable>; })}
          </View>
          <Text style={styles.helpCaption}>{isFaceARAvailable ? (faceStatus === 'tracking' ? 'Wajah terdeteksi. Aksesori akan ikut tersimpan pada frame ini.' : 'Aksesori dipilih khusus untuk frame ini; arahkan wajah ke kamera saat preview.') : 'Untuk aksesori yang menempel pada wajah, gunakan IPA native iOS terbaru dan perangkat yang mendukung Face Tracking.'}</Text>
        </View>

        <View style={styles.infoNote}><Crop size={18} color={BLUE}/><Text style={styles.infoNoteText}>Panduan crop mengikuti rasio slot bingkai ({aspectRatio.toFixed(2)}:1). Auto crop mencoba menjaga area tubuh/wajah tetap masuk sebelum foto ditempatkan ke frame.</Text></View>
        <View style={styles.wizardActionRow}>
          <Pressable style={styles.secondaryWideButton} onPress={() => setScreen('poseSetup')}><Text style={styles.secondaryWideText}>Kembali</Text></Pressable>
          <Pressable style={[styles.primaryButton, { flex: 1 }]} onPress={() => { setCameraReady(false); setRetakeIndex(null); setSequenceStep(0); setScreen('camera'); }}><Camera size={17} color="#FFFFFF"/><Text style={styles.primaryButtonText}>Mulai Sesi Foto</Text><ChevronRight size={17} color="#FFFFFF"/></Pressable>
        </View>
      </ScrollView>
    );
  };

  const renderCamera = () => {
    const frameNumber = Math.min(targetFrameCount, captureFrameIndex + 1);
    const aspectRatio = getFrameAspectRatio(captureFrameIndex);
    const useNativeFaceAR = cameraFrameSettings.faceFxEnabled && NativeFaceARView && isFaceARAvailable;
    const exitCapture = () => {
      if (photos.length > 0) { setReviewIndex(0); setScreen('review'); }
      else setScreen('captureSetup');
    };

    return (
      <View style={styles.cameraScreen}>
        <View style={styles.cameraHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel="Kembali" style={styles.cameraExitButton} disabled={busy || sequenceActive} onPress={exitCapture}><X size={20} color="#FFFFFF"/></Pressable>
          <View style={styles.cameraHeaderCenter}><Text style={styles.cameraHeaderEyebrow}>POSEPOP PHOTO BOOTH</Text><Text style={styles.cameraHeaderTitle}>{`FOTO ${frameNumber} DARI ${targetFrameCount}`}</Text></View>
          <View style={styles.headerActions}>
            <StudioIconButton icon={Zap} label={flash ? 'Matikan flash' : 'Nyalakan flash'} active={flash} disabled={busy || sequenceActive || Boolean(cameraFrameSettings.faceFxEnabled)} onPress={() => setFlash(!flash)}/>
            <StudioIconButton icon={RefreshCw} label="Ganti kamera" disabled={busy || sequenceActive || Boolean(cameraFrameSettings.faceFxEnabled)} onPress={() => { setCameraReady(false); setPictureSize(undefined); setFacing((old) => old === 'front' ? 'back' : 'front'); }}/>
          </View>
        </View>

        <View style={styles.cameraPreviewStage}>
          {useNativeFaceAR ? (
            <NativeFaceARView
              ref={faceARRef}
              style={StyleSheet.absoluteFill}
              effect={cameraFrameSettings.faceEffect}
              effectMode={cameraFrameSettings.faceEffectMode}
              intensity={cameraFrameSettings.faceEffectIntensity}
              isActive={screen === 'camera' && cameraFrameSettings.faceFxEnabled}
              onStatusChanged={(event: any) => {
                const status = event?.nativeEvent?.status || 'starting';
                setFaceStatus(status);
                setFaceStatusMessage(event?.nativeEvent?.message || '');
                setCameraReady(status === 'tracking');
              }}
            />
          ) : cameraPermission?.granted ? (
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing={facing}
              flash={flash ? 'on' : 'off'}
              zoom={zoom}
              pictureSize={pictureSize}
              onCameraReady={() => { setCameraReady(true); void configureMaximumPictureSize(); }}
              onMountError={(event) => Alert.alert('Kamera tidak tersedia', event.message)}
            />
          ) : (
            <View style={styles.permissionBox}>
              <View style={styles.permissionIcon}><Camera size={30} color={BLUE}/></View>
              <Text style={styles.permissionTitle}>Izinkan akses kamera</Text>
              <Text style={styles.permissionText}>PosePop membutuhkan kamera untuk mengambil foto.</Text>
              <Pressable style={styles.primaryButton} onPress={requestCameraPermission}><Text style={styles.primaryButtonText}>Aktifkan kamera</Text></Pressable>
            </View>
          )}
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: getFilter(cameraFrameSettings.filterId).tint }]}/>
          {renderPoseOverlay()}
          <View pointerEvents="none" style={styles.cropGuideOverlay}><View style={[styles.cameraAutoCropGuide, { aspectRatio }]}/></View>
          <View pointerEvents="none" style={styles.viewfinderCorners}>
            <View style={[styles.corner, styles.cornerTL]} /><View style={[styles.corner, styles.cornerTR]} /><View style={[styles.corner, styles.cornerBL]} /><View style={[styles.corner, styles.cornerBR]} />
          </View>
          <View style={styles.cameraOverlayTop}>
            <View style={styles.viewfinderTopBadge}><View style={styles.liveDotSmall}/><Text style={styles.viewfinderBadgeText}>{mode === 'strip' ? `STRIP ${photos.length}/${targetFrameCount}` : 'SINGLE PHOTO'}</Text></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Ubah timer" disabled={busy || sequenceActive} style={styles.timerBadge} onPress={() => setTimer((old) => old === 0 ? 3 : old === 3 ? 5 : old === 5 ? 10 : 0)}><Timer size={13} color="#FFFFFF"/><Text style={styles.viewfinderBadgeText}>{timer === 0 ? 'OFF' : `${timer}s`}</Text></Pressable>
          </View>
          {countdown !== null ? <View style={styles.countdownOverlay}><Text style={styles.countdownEyebrow}>{sequenceActive ? `FRAME ${sequenceStep} / ${targetFrameCount}` : 'GET READY'}</Text><Text style={styles.countdownText}>{countdown}</Text><Text style={styles.countdownSubtext}>PosePop Studio</Text></View> : null}
          {cameraFrameSettings.faceFxEnabled && isFaceARAvailable ? <View style={styles.faceFxStatusBadge}><ScanFace size={13} color="#FFFFFF"/><Text style={styles.faceFxStatusText}>{faceStatus === 'tracking' ? 'FACE FX AKTIF' : faceStatus === 'face-lost' ? 'ARAHKAN WAJAH KE KAMERA' : 'MENCARI WAJAH…'}</Text></View> : null}
          {cameraFrameSettings.faceFxEnabled && !isFaceARAvailable ? <View style={styles.faceFxStatusBadge}><Text style={styles.faceFxStatusText}>FACE FX BELUM TERSEDIA PADA BUILD INI</Text></View> : null}
          {captureHint ? <View style={styles.captureHintBadge}><Text style={styles.captureHintText}>{captureHint}</Text></View> : null}
          <View style={styles.zoomRow}>{[{ label: '1×', value: 0 }, { label: '1.5×', value: 0.25 }, { label: '2×', value: 0.5 }].map((item) => <Pressable key={item.label} disabled={busy || sequenceActive} onPress={() => setZoom(item.value)} style={[styles.zoomButton, zoom === item.value && styles.zoomActive]}><Text style={[styles.zoomText, zoom === item.value && styles.zoomTextActive]}>{item.label}</Text></Pressable>)}</View>
        </View>

        <View style={styles.cameraCaptureFooter}>
          <View style={styles.cameraCaptureMeta}>
            <Text style={styles.cameraCaptureMode}>{captureFlow === 'automatic' ? 'AUTO STRIP' : 'MANUAL CAPTURE'} · {getFilter(cameraFrameSettings.filterId).name}</Text>
            <Text style={styles.cameraCaptureSub}>{activeFramePose.name}{cameraFrameSettings.faceFxEnabled ? ` · ${cameraFrameSettings.faceEffect}` : ''}</Text>
          </View>
          <View style={styles.cameraCaptureProgress}>{Array.from({ length: targetFrameCount }).map((_, index) => <View key={index} style={[styles.cameraCaptureProgressTrack, index < photos.length && styles.cameraCaptureProgressDone, index === captureFrameIndex && styles.cameraCaptureProgressActive]}/>)}</View>
          <View style={styles.cameraShutterRow}>
            <View style={styles.cameraShutterSpacer}/>
            <Pressable accessibilityRole="button" accessibilityLabel="Ambil foto" disabled={busy || !cameraPermission?.granted || !cameraReady} style={[styles.shutterOuter, (busy || !cameraReady) && styles.shutterBusy]} onPress={takePhoto}><View style={styles.shutterInner}/></Pressable>
            <View style={styles.cameraShutterSide}><Text style={styles.cameraShutterSideText}>{timer === 0 ? 'Tanpa timer' : `Timer ${timer}s`}</Text><Text style={styles.cameraShutterSideText}>{cameraReady ? 'Kamera siap' : 'Menyiapkan…'}</Text></View>
          </View>
        </View>
      </View>
    );
  };

  const renderReview = () => {
    const selectedPhoto = photos[reviewIndex] || photos[0];
    const targetCount = targetFrameCount;
    const complete = photos.length >= targetCount;
    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.reviewPage}>
        <View style={styles.reviewHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel="Kembali ke kamera" onPress={() => setScreen('camera')} style={styles.backButton}><ChevronLeft size={21} color={DEEP}/></Pressable>
          <View style={{ flex: 1 }}><Text style={styles.pageTitle}>Review pemotretan</Text><Text style={styles.pageSubtitle}>Periksa setiap frame sebelum memilih desain.</Text></View>
          <View style={styles.reviewCountBadge}><Text style={styles.reviewCountText}>{photos.length}/{targetCount}</Text></View>
        </View>

        {selectedPhoto ? (
          <View style={styles.reviewHero}>
            <Image source={{ uri: selectedPhoto.uri }} resizeMode="contain" style={styles.reviewHeroImage}/>
            <View style={styles.reviewHeroMeta}><Text style={styles.reviewFrameLabel}>FRAME {String(reviewIndex + 1).padStart(2, '0')}</Text><Text style={styles.reviewSourceLabel}>{selectedPhoto.source === 'camera' ? 'Camera capture' : 'Imported from Photos'}{selectedPhoto.width && selectedPhoto.height ? ` · ${selectedPhoto.width}×${selectedPhoto.height}` : ''}</Text></View>
          </View>
        ) : (
          <View style={styles.emptyBox}><Images size={42} color={BLUE}/><Text style={styles.emptyTitle}>Belum ada foto</Text><Text style={styles.helpCaption}>Ambil foto menggunakan kamera atau pilih dari galeri.</Text></View>
        )}

        <View style={styles.reviewActionRow}>
          <Pressable disabled={!selectedPhoto || busy} onPress={() => retakePhoto(reviewIndex)} style={[styles.reviewActionButton, !selectedPhoto && styles.actionDisabled]}><RotateCcw size={16} color={BLUE}/><Text style={styles.reviewActionText}>Retake frame</Text></Pressable>
          <Pressable disabled={!selectedPhoto || busy} onPress={() => removePhoto(reviewIndex)} style={[styles.reviewActionButton, styles.reviewDeleteButton, !selectedPhoto && styles.actionDisabled]}><Trash2 size={16} color="#CB6675"/><Text style={styles.reviewDeleteText}>Hapus</Text></Pressable>
        </View>

        <SectionHeading title="Semua frame" action={photos.length < targetCount ? 'Tambah dari galeri' : undefined} onAction={photos.length < targetCount ? choosePhotos : undefined}/>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.reviewThumbsRow}>
          {photos.map((photo, index) => (
            <Pressable key={photo.id} accessibilityRole="button" accessibilityState={{ selected: reviewIndex === index }} onPress={() => setReviewIndex(index)} style={[styles.reviewThumbCard, reviewIndex === index && styles.reviewThumbCardActive]}>
              <Image source={{ uri: photo.uri }} resizeMode="cover" style={styles.reviewThumbImage}/>
              <View style={styles.reviewThumbLabel}><Text style={[styles.reviewThumbNumber, reviewIndex === index && styles.reviewThumbNumberActive]}>{String(index + 1).padStart(2, '0')}</Text>{photo.source === 'camera' ? <Camera size={10} color={reviewIndex === index ? BLUE : MUTED}/> : <Images size={10} color={reviewIndex === index ? BLUE : MUTED}/>}</View>
            </Pressable>
          ))}
          {photos.length < targetCount ? <Pressable onPress={() => setScreen('camera')} style={styles.reviewAddFrame}><ImagePlus size={21} color={BLUE}/><Text style={styles.reviewAddText}>Tambah frame</Text></Pressable> : null}
        </ScrollView>

        <View style={styles.reviewProgressPanel}>
          <View style={styles.rowBetween}><Text style={styles.reviewProgressTitle}>Progress photo booth</Text><Text style={styles.reviewProgressValue}>{photos.length} dari {targetCount}</Text></View>
          <View style={styles.reviewProgressTrack}><View style={[styles.reviewProgressFill, { width: `${Math.min(100, (photos.length / targetCount) * 100)}%` as any }]}/></View>
          <Text style={styles.helpCaption}>{complete ? 'Semua foto sudah siap. Kamu bisa lanjut memilih template.' : `Masih perlu ${targetCount - photos.length} foto. Tambahkan frame atau kembali ke kamera.`}</Text>
        </View>

        {complete ? (
          <Pressable accessibilityRole="button" onPress={continueToDesign} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Lanjut ke template</Text><ChevronRight size={17} color="#FFFFFF"/></Pressable>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setScreen('camera')} style={styles.primaryButton}><Camera size={17} color="#FFFFFF"/><Text style={styles.primaryButtonText}>Lanjut mengambil foto</Text></Pressable>
        )}
        <Pressable onPress={() => Alert.alert('Mulai sesi baru?', 'Foto pada sesi ini akan dilepas dari editor. Salinan yang sudah tersimpan di Photos tetap aman.', [{ text: 'Batal', style: 'cancel' }, { text: 'Mulai baru', style: 'destructive', onPress: resetSession }])} style={styles.secondaryWideButton}><Text style={styles.secondaryWideText}>Mulai sesi baru</Text></Pressable>
      </ScrollView>
    );
  };

  const renderTemplates = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pageContent}>
      <View style={styles.screenTitleRow}>
        <View style={styles.screenTitleIcon}><LayoutGrid size={22} color={BLUE}/></View>
        <View style={{ flex: 1 }}><Text style={styles.pageTitle}>Template Studio</Text><Text style={styles.pageEyebrow}>LAYERED PHOTO DESIGNER</Text></View>
        <View style={styles.templateCountBadge}><Text style={styles.templateCountBadgeText}>{TEMPLATES.length} DESIGNS</Text></View>
      </View>
      <Text style={styles.pageSubtitle}>Pilih desain berlapis, atur susunan foto, lalu sesuaikan crop setiap frame sebelum diekspor.</Text>
      <Pressable style={styles.customFrameImportButton} onPress={importCustomFrame}>
        <View style={styles.homeQuickIcon}><ImagePlus size={20} color={BLUE}/></View>
        <View style={{ flex: 1 }}><Text style={styles.customFrameImportTitle}>{customFrame ? 'Ganti bingkai buatan sendiri' : 'Tambah desain bingkai sendiri'}</Text><Text style={styles.customFrameImportNote}>{customFrame ? `${customFrame.slots.length} area foto terdeteksi · ${customFrame.name}` : 'Impor PNG/JPG · deteksi frame otomatis'}</Text></View>
        <ChevronRight size={18} color={BLUE}/>
      </Pressable>

      <View style={styles.countPanel}>
        <View style={styles.rowBetween}><Text style={styles.panelHeading}>Jumlah foto</Text><Text style={styles.countHintBadge}>{photoCount} FRAME</Text></View>
        {customFrame ? <Text style={styles.helpCaption}>Jumlah frame dikunci sesuai hasil deteksi bingkai custom: {customFrame.slots.length} area foto.</Text> : <View style={styles.countRow}>{COUNTS.map((count) => <Pressable key={count} accessibilityRole="button" accessibilityState={{ selected: photoCount === count }} style={[styles.countButton, photoCount === count && styles.countButtonActive]} onPress={() => updateCount(count)}><Text style={[styles.countNumber, photoCount === count && styles.countNumberActive]}>{count}</Text><Text style={[styles.countCaption, photoCount === count && styles.countNumberActive]}>foto</Text></Pressable>)}</View>}
        <Text style={styles.helpCaption}>{photoCount === 4 ? 'Default: dua kolom × dua baris.' : photoCount === 6 ? 'Default: tiga kolom × dua baris.' : photoCount === 5 ? 'Default: dua baris dua foto, satu landscape di bawah.' : photoCount === 7 ? 'Default: tiga + tiga, satu landscape di bawah.' : photoCount === 8 ? 'Default: empat + empat.' : `Atur variasi layout untuk ${photoCount} foto.`}</Text>
        {!customFrame && mode === 'strip' ? <View style={styles.layoutOptionRow}>{getPhotoLayoutOptions(photoCount).map((option) => <Pressable key={option.id} onPress={() => changeLayoutPreset(option.id)} style={[styles.layoutOptionCard, layoutPreset === option.id && styles.layoutOptionCardActive]}><LayoutPreview count={photoCount} preset={option.id}/><Text style={[styles.layoutOptionText, layoutPreset === option.id && { color: BLUE }]}>{option.label}</Text></Pressable>)}</View> : null}
      </View>

      <View style={styles.templateCategoryHeader}><Text style={styles.sectionHeadingText}>Koleksi desain</Text><Text style={styles.templateCountText}>{visibleTemplates.length} TEMPLATE</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templateCategoryRow}>
        {TEMPLATE_CATEGORIES.map((category) => {
          const CategoryIcon = category.icon;
          const active = templateCategory === category.id;
          return <Pressable key={category.id} onPress={() => setTemplateCategory(category.id)} style={[styles.templateCategoryChip, active && styles.templateCategoryChipActive]}><CategoryIcon size={14} color={active ? BLUE : MUTED}/><Text style={[styles.templateCategoryText, active && styles.templateCategoryTextActive]}>{category.label}</Text></Pressable>;
        })}
      </ScrollView>

      <View style={styles.templateGrid}>{visibleTemplates.map((template) => <TemplateCard key={template.id} item={template} selected={!customFrame && templateId === template.id} count={mode === 'single' ? 1 : photoCount} layoutPreset={mode === 'single' ? 'single' : layoutPreset} onPress={() => { setTemplateId(template.id); setCustomFrame(null); AsyncStorage.removeItem('@posepop/custom-frame-v1').catch(() => {}); }} />)}</View>
      {customFrame ? <View style={styles.customFrameActiveNote}><CheckCircle2 size={17} color="#36A77B"/><View style={{ flex: 1 }}><Text style={styles.customFrameActiveTitle}>Bingkai custom aktif</Text><Text style={styles.customFrameActiveText}>{customFrame.slots.length} frame terdeteksi. Foto akan ditempatkan di bawah layer PNG sehingga lubang berbentuk hati, oval, atau bentuk dekoratif tetap mengikuti desain.</Text></View><Pressable onPress={() => { setCustomFrame(null); AsyncStorage.removeItem('@posepop/custom-frame-v1').catch(() => {}); }}><X size={17} color={MUTED}/></Pressable></View> : null}

      <View style={styles.templateLayerNote}>
        <View style={styles.templateLayerNoteIcon}><Layers size={17} color={BLUE}/></View>
        <View style={{ flex: 1 }}><Text style={styles.templateLayerNoteTitle}>Layered template engine</Text><Text style={styles.templateLayerNoteText}>Background · texture · photo slots · frame · ornaments · typography. Foto tetap terpisah dari dekorasi sehingga dapat diubah tanpa merusak desain.</Text></View>
      </View>

      {photos.length > 0 ? (
        <View style={styles.templateMiniPreviewPanel}>
          <View style={styles.rowBetween}><Text style={styles.panelHeading}>Preview desain aktif</Text><Text style={styles.previewFrameCount}>{photos.length} FOTO</Text></View>
          <View style={styles.templateCanvasPreview}><PhotoStripCanvas template={selectedTemplate} photos={photos} photoCount={mode === 'single' ? 1 : photoCount} caption={caption} sticker={sticker} filterTint="transparent" layoutPreset={layoutPreset} headline={templateHeadline} printDate={printDate} showDate={showPrintDate} showFrameNumbers={showFrameNumbers} customFrame={customFrame}/></View>
        </View>
      ) : null}

      <View style={styles.countPanel}>
        <Text style={styles.panelHeading}>Layer typography</Text>
        <Text style={styles.editorFieldLabel}>Judul utama</Text>
        <TextInput value={templateHeadline} onChangeText={setTemplateHeadline} placeholder={selectedTemplate.header} placeholderTextColor="#A0B0C5" style={styles.captionInput} maxLength={34}/>
        <Text style={[styles.editorFieldLabel, { marginTop: 10 }]}>Caption bawah</Text>
        <TextInput value={caption} onChangeText={setCaption} placeholder="Contoh: our little memories" placeholderTextColor="#A0B0C5" style={styles.captionInput} maxLength={42}/>
        <Text style={[styles.editorFieldLabel, { marginTop: 10 }]}>Tanggal cetak</Text>
        <TextInput value={printDate} onChangeText={setPrintDate} placeholder="04 DES 2026" placeholderTextColor="#A0B0C5" style={styles.captionInput} maxLength={24}/>
        <View style={styles.templateOptionRow}>
          <Pressable onPress={() => setShowPrintDate((value) => !value)} style={[styles.templateOptionButton, showPrintDate && styles.templateOptionButtonActive]}><Eye size={14} color={showPrintDate ? BLUE : MUTED}/><Text style={styles.templateOptionText}>Tampilkan tanggal</Text><View style={[styles.optionToggle, showPrintDate && styles.optionToggleActive]}/></Pressable>
          <Pressable onPress={() => setShowFrameNumbers((value) => !value)} style={[styles.templateOptionButton, showFrameNumbers && styles.templateOptionButtonActive]}><Ticket size={14} color={showFrameNumbers ? BLUE : MUTED}/><Text style={styles.templateOptionText}>Nomor frame</Text><View style={[styles.optionToggle, showFrameNumbers && styles.optionToggleActive]}/></Pressable>
        </View>
        <Text style={styles.helpCaption}>Judul, caption, tanggal, dan nomor frame berada pada layer typography terpisah dari foto.</Text>
      </View>
      <Pressable style={styles.primaryButton} onPress={() => {
        if (photos.length > 0) {
          const required = targetFrameCount;
          if (photos.length >= required) setScreen('result');
          else {
            setFramePoseIds((current) => Array.from({ length: required }, (_, index) => current[index] || ''));
            setActivePoseFrame(Math.min(photos.length, required - 1));
            setScreen('poseSetup');
          }
        } else {
          setMode('strip');
          setRetakeIndex(null);
          setScreen('setup');
        }
      }}><Camera size={16} color="#FFFFFF"/><Text style={styles.primaryButtonText}>{photos.length > 0 ? 'Edit hasil dengan template ini' : `Mulai sesi · ${photoCount} frame`}</Text></Pressable>
    </ScrollView>
  );

  const renderPoses = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pageContent}>
      <Text style={styles.pageTitle}>Pose Lab 3D</Text>
      <Text style={styles.pageSubtitle}>Pilih pose, putar mannequin 3D dengan satu jari, cubit untuk zoom, atau analisis foto full-body menjadi estimasi skeleton 3D.</Text>
      <View style={styles.pose3DCard}>
        {NativePose3DView && isPosePopNativeAvailable && selectedPose.id.startsWith('pose-') ? (
          <NativePose3DView style={styles.pose3DViewer} poseJSON={activePoseJSON} />
        ) : (
          <View style={styles.pose3DFallback}>
            {customPose ? <Image source={{ uri: customPose }} resizeMode="contain" style={{ width: '100%', height: '100%' }} /> : <PoseImage source={selectedPose.source} style={{ width: '100%', height: '100%' }} opacity={0.85} />}
            <View style={styles.nativeRequiredBadge}><Text style={styles.nativeRequiredText}>{customPose ? 'Foto pose dipakai sebagai panduan 2D di Expo Go' : '3D interaktif aktif setelah build native'}</Text></View>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.posePreviewName}>{customPoseJoints ? 'Custom Pose · 3D Estimate' : selectedPose.name}</Text>
          <Text style={styles.posePreviewHint}>{customPoseJoints ? `${customPoseJoints.length} titik sendi dari foto. Model dapat diputar dan diperbesar.` : selectedPose.hint}</Text>
          <Text style={styles.pose3DHint}>Geser untuk memutar · Cubit untuk zoom</Text>
          <View style={{ marginTop: 10 }}><Pill label={poseEnabled ? 'Panduan kamera aktif' : 'Panduan nonaktif'} active={poseEnabled} onPress={() => setPoseEnabled((old) => !old)} icon={<Sparkles size={14} color={poseEnabled ? BLUE : MUTED}/>} /></View>
          <View style={{ marginTop: 8 }}><Pill label={show3DGuide ? 'Overlay 3D aktif' : 'Aktifkan overlay 3D'} active={show3DGuide} onPress={() => setShow3DGuide((old) => !old)} icon={<ScanFace size={14} color={show3DGuide ? BLUE : MUTED}/>} /></View>
        </View>
      </View>
      <View style={styles.infoNote}><Sparkles size={18} color={BLUE}/><Text style={styles.infoNoteText}>Di iOS native, Apple Vision 3D Body Pose mengestimasi hingga 17 titik sendi dari foto. Hasilnya menjadi mannequin/skeleton 3D, bukan rekonstruksi tubuh fotorealistis.</Text></View>
      <View style={styles.modeRow}>
        <Pill label="Solo" icon={<PersonStanding size={14} color={poseMode === 'solo' ? BLUE : MUTED}/>} active={poseMode === 'solo'} onPress={() => { setPoseMode('solo'); setCustomPose(null); setCustomPoseJoints(null); }} />
        <Pill label="Duo" icon={<Users size={14} color={poseMode === 'duo' ? BLUE : MUTED}/>} active={poseMode === 'duo'} onPress={() => { setPoseMode('duo'); setCustomPose(null); setCustomPoseJoints(null); }} />
        <Pill label="Trio" icon={<Users size={14} color={poseMode === 'trio' ? BLUE : MUTED}/>} active={poseMode === 'trio'} onPress={() => { setPoseMode('trio'); setCustomPose(null); setCustomPoseJoints(null); }} />
      </View>
      <SectionHeading title="Pose favorit" action="Upload foto pose + 3D" onAction={chooseCustomPose} />
      <View style={styles.poseGrid}>{(poseMode === 'solo' ? POSES : poseMode === 'duo' ? DUO_POSES : TRIO_POSES).map((pose) => <Pressable key={pose.id} onPress={() => { setPoseId(pose.id); setCustomPose(null); setCustomPoseJoints(null); setPoseEnabled(true); }} style={[styles.poseCard, poseId === pose.id && !customPose && styles.poseCardActive]}><View style={styles.poseThumb}><PoseImage source={pose.source} style={styles.poseThumbImage} opacity={0.9} /></View><Text style={styles.poseName} numberOfLines={1}>{pose.name}</Text></Pressable>)}</View>
      <SectionHeading title="Transparansi panduan" />
      <View style={styles.countRow}>{[{ value: 0.25, label: 'Tipis' }, { value: 0.4, label: 'Normal' }, { value: 0.58, label: 'Jelas' }].map((item) => <Pressable key={item.value} onPress={() => setPoseOpacity(item.value)} style={[styles.opacityButton, poseOpacity === item.value && styles.countButtonActive]}><Text style={[styles.opacityLabel, poseOpacity === item.value && styles.countNumberActive]}>{item.label}</Text></Pressable>)}</View>
      <SectionHeading title="Pelacakan tubuh langsung" action="Buka Body AR" onAction={() => setScreen('bodyAR')} />
      <View style={styles.infoNote}><Camera size={18} color={BLUE}/><Text style={styles.infoNoteText}>Body AR memakai kamera belakang dan menampilkan skeleton 3D yang mengikuti gerakan tubuh secara langsung. Posisikan seluruh badan terlihat oleh kamera.</Text></View>
      <Pressable style={styles.primaryButton} onPress={() => {
        const targetCount = mode === 'single' ? 1 : photoCount;
        setFramePoseIds(Array.from({ length: targetCount }, (_, index) => index === 0 ? poseId : ''));
        setActivePoseFrame(0);
        setScreen('poseSetup');
      }}><Camera size={16} color="#FFFFFF"/><Text style={styles.primaryButtonText}>Gunakan pose ini dan atur frame lain</Text></Pressable>
    </ScrollView>
  );



  const toggleFaceFavorite = async (effectId: string) => {
    const next = faceFavoriteIds.includes(effectId)
      ? faceFavoriteIds.filter((id) => id !== effectId)
      : [...faceFavoriteIds, effectId];
    setFaceFavoriteIds(next);
    try { await AsyncStorage.setItem(FACE_FAVORITES_KEY, JSON.stringify(next)); }
    catch (error) { console.warn('Gagal menyimpan favorit Face FX:', error); }
  };

  const chooseFaceEffectMode = (mode: FaceEffectMode) => {
    setFaceEffectMode(mode);
    setFaceFavoritesOnly(false);
    const first = FACE_EFFECTS.find((effect) => effect.mode === mode && (faceEffectCategory === 'all' || effect.category === faceEffectCategory));
    if (first) setFaceEffect(first.id);
  };

  const selectFaceEffect = (effect: FaceEffect) => {
    setFaceEffect(effect.id);
    setFaceEffectMode(effect.mode);
    setFaceFavoritesOnly(false);
  };

  const saveARCapture = async (ref: React.RefObject<any>, label: string) => {
    try {
      if (!ref.current?.capture) return Alert.alert('Build native diperlukan', 'Fitur capture AR tersedia pada build iOS native PosePop.');
      const permission = await MediaLibrary.requestPermissionsAsync(true);
      if (!permission.granted) return Alert.alert('Izin Photos diperlukan', 'Aktifkan izin Photos untuk menyimpan hasil AR.');
      const result = await ref.current.capture();
      if (!result?.uri) throw new Error('Kamera AR tidak mengembalikan file.');
      await MediaLibrary.saveToLibraryAsync(result.uri);
      Alert.alert('Tersimpan! ✨', `${label} berhasil disimpan ke Photos.`);
    } catch (error: any) {
      Alert.alert('Capture AR gagal', error?.message || 'Coba lagi.');
    }
  };

  const renderFaceAR = () => (
    <ScrollView contentContainerStyle={styles.arPage} showsVerticalScrollIndicator={false}>
      <View style={styles.arHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={() => setScreen(faceARReturnScreen)} style={styles.backButton}><ChevronLeft size={21} color={DEEP}/></Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.pageTitle}>Face FX Studio</Text>
          <Text style={styles.pageSubtitle}>Pilih efek wajah 2D atau aksesori 3D yang mengikuti gerakan kepala.</Text>
        </View>
      </View>
      <View style={styles.arCameraFrame}>
        {NativeFaceARView && isFaceARAvailable ? (
          <NativeFaceARView
            ref={faceARRef}
            style={styles.arNativeView}
            effect={faceEffect}
            effectMode={faceEffectMode}
            intensity={faceEffectIntensity}
            isActive={screen === 'faceAR'}
            onStatusChanged={(event: any) => { setFaceStatus(event?.nativeEvent?.status || 'starting'); setFaceStatusMessage(event?.nativeEvent?.message || ''); }}
          />
        ) : (
          <View style={styles.arUnavailable}>
            <ScanFace size={42} color={BLUE}/>
            <Text style={styles.arUnavailableTitle}>Face FX Camera</Text>
            <Text style={styles.arUnavailableText}>Live face tracking dan filter landmark membutuhkan custom iOS build yang memuat ARKit. Expo Go hanya menampilkan katalog dan kontrol efek.</Text>
            <Text style={styles.arStatusPill}>Status: {isFaceARAvailable ? faceStatus : posePopNativeDiagnostics}</Text>
          </View>
        )}
        <View pointerEvents="none" style={styles.arLiveBadge}><View style={[styles.liveDot, faceStatus === 'tracking' && styles.liveDotTracking]}/><Text style={styles.arLiveText}>{faceStatus === 'tracking' ? 'FACE TRACKING' : faceStatus === 'face-lost' ? 'WAJAH TIDAK TERDETEKSI' : 'FACE FX CAMERA'}</Text></View>
        {faceEffectMode === '2d' ? <View pointerEvents="none" style={styles.faceModeBadge}><Text style={styles.faceModeBadgeText}>2D LANDMARK FILTER</Text></View> : <View pointerEvents="none" style={styles.faceModeBadge}><Text style={styles.faceModeBadgeText}>3D AR ACCESSORY</Text></View>}
      </View>
      <View style={styles.arInfoRow}>
        <View style={styles.statusInline}><View style={[styles.liveDotBlue, faceStatus === 'tracking' && styles.liveDotTracking]}/><Text style={styles.arStatusText}>{faceStatus === 'tracking' ? 'Wajah terdeteksi' : faceStatus === 'unsupported' ? 'Perangkat tidak mendukung' : faceStatus === 'face-lost' ? 'Arahkan wajah ke kamera' : faceStatus === 'error' ? 'AR mengalami error' : faceStatus === 'interrupted' ? 'Kamera dijeda' : isFaceARAvailable ? 'Menyiapkan tracking…' : (posePopNativeDiagnostics || 'Native build diperlukan')}</Text></View>
        <Text style={styles.arPrivacyText}>On-device · tanpa upload</Text>
      </View>
      {faceStatusMessage ? <Text style={styles.faceStatusMessage}>{faceStatusMessage}</Text> : null}
      <View style={styles.faceModeSwitch}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: faceEffectMode === '2d' }} onPress={() => chooseFaceEffectMode('2d')} style={[styles.faceModeOption, faceEffectMode === '2d' && styles.faceModeOptionActive]}><Sparkles size={17} color={faceEffectMode === '2d' ? BLUE : MUTED}/><Text style={[styles.faceModeText, faceEffectMode === '2d' && styles.faceModeTextActive]}>2D Face Filters</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: faceEffectMode === '3d' }} onPress={() => chooseFaceEffectMode('3d')} style={[styles.faceModeOption, faceEffectMode === '3d' && styles.faceModeOptionActive]}><ScanFace size={17} color={faceEffectMode === '3d' ? BLUE : MUTED}/><Text style={[styles.faceModeText, faceEffectMode === '3d' && styles.faceModeTextActive]}>3D AR Effects</Text></Pressable>
      </View>
      <View style={styles.faceCatalogHeader}>
        <View><Text style={styles.sectionHeadingText}>{faceEffectMode === '2d' ? 'Face filter collection' : '3D accessory collection'}</Text><Text style={styles.faceCatalogSub}>{visibleFaceEffects.length} efek tersedia</Text></View>
        <Pressable style={styles.favoriteFilterButton} onPress={() => setFaceFavoritesOnly(!faceFavoritesOnly)}><Heart size={14} color={faceFavoritesOnly ? '#E66B93' : MUTED} fill={faceFavoritesOnly ? '#E66B93' : 'transparent'}/><Text style={[styles.favoriteFilterText, faceFavoritesOnly && { color: '#D85D86' }]}>{faceFavoritesOnly ? 'Favorit' : 'Semua'}</Text></Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.faceCategoryRow}>
        {FACE_CATEGORIES.map((category) => { const CategoryIcon = category.icon; const active = faceEffectCategory === category.id; return <Pressable key={category.id} onPress={() => { setFaceEffectCategory(category.id); setFaceFavoritesOnly(false); const first = FACE_EFFECTS.find((effect) => effect.mode === faceEffectMode && (category.id === 'all' || effect.category === category.id)); if (first) setFaceEffect(first.id); }} style={[styles.faceCategoryChip, active && styles.faceCategoryChipActive]}><CategoryIcon size={14} color={active ? BLUE : MUTED}/><Text style={[styles.faceCategoryText, active && styles.faceCategoryTextActive]}>{category.label}</Text></Pressable>; })}
      </ScrollView>
      {visibleFaceEffects.length > 0 ? (
        <View style={styles.faceEffectGrid}>
          {visibleFaceEffects.map((effect) => {
            const EffectIcon = effect.icon;
            const active = faceEffect === effect.id;
            const favorite = faceFavoriteIds.includes(effect.id);
            return (
              <View key={effect.id} style={[styles.faceEffectCard, active && styles.faceEffectCardActive]}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Pilih ${effect.name}`} accessibilityState={{ selected: active }} onPress={() => selectFaceEffect(effect)} style={styles.faceEffectSelect}>
                  <View style={[styles.faceEffectIconWrap, active && styles.faceEffectIconWrapActive]}><EffectIcon size={23} color={active ? BLUE : '#7488A2'} strokeWidth={1.9}/></View>
                  <Text style={[styles.faceEffectName, active && { color: BLUE }]} numberOfLines={1}>{effect.name}</Text>
                  <Text style={styles.faceEffectNote} numberOfLines={2}>{effect.note}</Text>
                  {active ? <View style={styles.faceSelectedMark}><Check size={10} color="#FFFFFF" strokeWidth={3}/></View> : null}
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={favorite ? `Hapus ${effect.name} dari favorit` : `Favoritkan ${effect.name}`} onPress={() => toggleFaceFavorite(effect.id)} style={styles.faceFavoriteButton}><Heart size={15} color={favorite ? '#E66B93' : '#A0AEC0'} fill={favorite ? '#E66B93' : 'transparent'}/></Pressable>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.faceEmptyFavorites}><Heart size={26} color="#D9A4B6"/><Text style={styles.faceEmptyTitle}>Belum ada efek favorit</Text><Text style={styles.faceEmptyNote}>Tekan ikon hati pada efek untuk menyimpannya di sini.</Text></View>
      )}
      <View style={styles.faceStrengthPanel}>
        <View style={styles.rowBetween}><View><Text style={styles.intensityTitle}>Effect intensity</Text><Text style={styles.helpCaption}>Atur ukuran atau transparansi overlay</Text></View><Text style={styles.intensityValue}>{Math.round(faceEffectIntensity * 100)}%</Text></View>
        <View style={styles.intensityChoices}>{[0.45, 0.65, 0.85, 1].map((value) => <Pressable key={value} onPress={() => setFaceEffectIntensity(value)} style={[styles.intensityChoice, faceEffectIntensity === value && styles.intensityChoiceActive]}><Text style={[styles.intensityChoiceText, faceEffectIntensity === value && { color: BLUE }]}>{Math.round(value * 100)}%</Text></Pressable>)}</View>
      </View>
      <View style={styles.infoNote}><Sparkles size={18} color={BLUE}/><Text style={styles.infoNoteText}>{faceEffectMode === '2d' ? 'Filter 2D memakai posisi mata dari ARFaceAnchor untuk menempatkan overlay relatif terhadap wajah. Efek tetap mengikuti rotasi dan posisi kepala; bentuk stiker berupa tekstur 2D.' : 'Aksesori 3D menggunakan geometri SceneKit yang menempel pada face anchor ARKit. Ukuran disesuaikan dari jarak antar mata agar lebih proporsional.'} Kamera dan landmark diproses lokal pada iPhone.</Text></View>
      {isFaceARAvailable && ['tracking', 'face-lost'].includes(faceStatus) ? <Pressable style={styles.primaryButton} onPress={() => { setFacing('front'); setCameraReady(false); setFaceFxEnabled(true); setScreen(faceARReturnScreen === 'camera' ? 'camera' : faceARReturnScreen === 'captureSetup' ? 'captureSetup' : 'setup'); }}><Camera size={16} color="#FFFFFF"/><Text style={styles.primaryButtonText}>Gunakan efek ini di kamera</Text></Pressable> : null}
      {isFaceARAvailable && faceStatus === 'tracking' ? <Pressable style={styles.secondaryWideButton} onPress={() => saveARCapture(faceARRef, 'Foto Face FX')}><Camera size={15} color={BLUE}/><Text style={styles.secondaryWideText}>Simpan foto Face FX</Text></Pressable> : null}
    </ScrollView>
  );

  const renderBodyAR = () => (
    <ScrollView contentContainerStyle={styles.arPage} showsVerticalScrollIndicator={false}>
      <View style={styles.arHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={() => setScreen('poses')} style={styles.backButton}><ChevronLeft size={21} color={DEEP}/></Pressable>
        <View style={{ flex: 1 }}><Text style={styles.pageTitle}>Body Motion AR</Text><Text style={styles.pageSubtitle}>Lihat kerangka 3D mengikuti gerakanmu.</Text></View>
      </View>
      <View style={styles.bodyCameraFrame}>
        {NativeBodyARView && isPosePopNativeAvailable ? (
          <NativeBodyARView ref={bodyARRef} style={styles.arNativeView} isActive={screen === 'bodyAR'} onStatusChanged={(event: any) => setBodyStatus(event?.nativeEvent?.status || 'tracking')} />
        ) : (
          <View style={styles.arUnavailable}>
            <Users size={42} color={BLUE}/>
            <Text style={styles.arUnavailableTitle}>Body Tracking AR</Text>
            <Text style={styles.arUnavailableText}>Fitur ini memakai ARKit Body Tracking melalui kamera belakang. Jalankan pada build iOS native, bukan Expo Go.</Text>
            <Text style={styles.arStatusPill}>Status: Perlu build native</Text>
          </View>
        )}
        <View pointerEvents="none" style={styles.arLiveBadge}><View style={styles.liveDot} /><Text style={styles.arLiveText}>BODY MOTION TRACKING</Text></View>
      </View>
      <View style={styles.arInfoRow}><View style={styles.statusInline}><View style={styles.liveDotBlue}/><Text style={styles.arStatusText}>{bodyStatus}</Text></View><Text style={styles.arPrivacyText}>Kamera belakang</Text></View>
      <View style={styles.infoNote}><Focus size={18} color={BLUE}/><Text style={styles.infoNoteText}>Letakkan ponsel stabil, mundur sekitar 2–3 meter, dan pastikan kepala hingga kaki terlihat. Body AR menampilkan skeleton 3D, bukan mesh pakaian atau tubuh.</Text></View>
      <Pressable style={styles.primaryButton} onPress={() => saveARCapture(bodyARRef, 'Foto Body AR')}><Camera size={16} color="#FFFFFF"/><Text style={styles.primaryButtonText}>Simpan tampilan Body AR</Text></Pressable>
    </ScrollView>
  );

  const renderGallery = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pageContent}>
      <View style={styles.screenTitleRow}><View style={styles.screenTitleIcon}><Images size={22} color={BLUE}/></View><View style={{ flex: 1 }}><Text style={styles.pageTitle}>Album PosePop</Text><Text style={styles.pageEyebrow}>YOUR STUDIO MEMORIES</Text></View></View>
      <Text style={styles.pageSubtitle}>Hasil strip yang kamu simpan dari sesi ini dan sesi sebelumnya.</Text>
      <Pressable style={styles.primaryButton} onPress={choosePhotos}><ImagePlus size={16} color="#FFFFFF"/><Text style={styles.primaryButtonText}>Pilih foto dari iPhone</Text></Pressable>
      {savedItems.length ? <View style={styles.savedGrid}>{savedItems.map((item) => <View key={item.id} style={styles.savedCard}><Image source={{ uri: item.uri }} style={styles.savedImage} resizeMode="cover" /><Text style={styles.savedTitle}>{item.title}</Text><Text style={styles.savedDate}>{new Date(item.createdAt).toLocaleDateString('id-ID')}</Text></View>)}</View> : <View style={styles.emptyBox}><Images size={42} color={BLUE}/><Text style={styles.emptyTitle}>Belum ada hasil tersimpan</Text><Text style={styles.helpCaption}>Simpan photo strip dari halaman preview. Hasilnya juga masuk ke aplikasi Photos iPhone.</Text></View>}
    </ScrollView>
  );

  const renderResult = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.resultPage}>
      <View style={styles.resultHeader}>
        <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={() => { setReviewIndex(0); setScreen('review'); }} style={styles.backButton}><ChevronLeft size={21} color={DEEP}/></Pressable>
        <View style={{ flex: 1 }}><Text style={styles.pageTitle}>Template Editor</Text><Text style={styles.pageSubtitle}>Atur desain dan crop tiap foto sebelum simpan.</Text></View>
      </View>
      <View style={styles.stripStage}>
        <ViewShot ref={stripRef} options={{ format: 'jpg', quality: 1, result: 'tmpfile', pixelRatio: 3 }}>
          <PhotoStripCanvas template={selectedTemplate} photos={photos} photoCount={mode === 'single' ? 1 : photoCount} caption={caption} sticker={sticker} filterTint="transparent" layoutPreset={layoutPreset} headline={templateHeadline} printDate={printDate} showDate={showPrintDate} showFrameNumbers={showFrameNumbers} customFrame={customFrame}/>
        </ViewShot>
        <View style={styles.previewCanvasMeta}><CheckCircle2 size={13} color="#4AAE87"/><Text style={styles.previewCanvasMetaText}>Preview komposisi · output dirender 3×</Text></View>
      </View>

      {photos.length < targetFrameCount ? <View style={styles.incompleteNote}><Text style={styles.infoNoteText}>Baru {photos.length} dari {targetFrameCount} foto. Kembali ke kamera untuk melengkapi strip.</Text><Pressable onPress={() => setScreen('camera')}><Text style={styles.link}>Lanjut foto ›</Text></Pressable></View> : null}

      <SectionHeading title="Edit foto per frame" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.editorFrameRow}>
        {photos.map((photo, index) => <Pressable key={photo.id} onPress={() => setSelectedPhotoIndex(index)} style={[styles.editorFrameCard, selectedPhotoIndex === index && styles.editorFrameCardActive]}><Image source={{ uri: photo.uri }} style={styles.editorFrameThumb} resizeMode="cover"/><View style={styles.editorFrameMeta}><Text style={[styles.editorFrameNumber, selectedPhotoIndex === index && { color: BLUE }]}>FRAME {index + 1}</Text>{selectedPhotoIndex === index ? <Check size={11} color={BLUE}/> : null}</View></Pressable>)}
      </ScrollView>
      {photos[selectedPhotoIndex] ? (
        <View style={styles.cropEditorPanel}>
          <View style={styles.rowBetween}><Text style={styles.cropEditorTitle}>Frame {selectedPhotoIndex + 1} · Crop & position</Text><Pressable onPress={replaceSelectedPhoto} style={styles.replaceFrameButton}><Replace size={13} color={BLUE}/><Text style={styles.replaceFrameText}>Ganti foto</Text></Pressable></View>
          <View style={styles.cropModeRow}><Pressable onPress={() => adjustSelectedPhoto('fill')} style={[styles.cropModeButton, (photos[selectedPhotoIndex].fitMode || 'cover') === 'cover' && styles.cropModeButtonActive]}><Crop size={14} color={(photos[selectedPhotoIndex].fitMode || 'cover') === 'cover' ? BLUE : MUTED}/><Text style={styles.cropModeText}>Fill frame</Text></Pressable><Pressable onPress={() => adjustSelectedPhoto('fit')} style={[styles.cropModeButton, photos[selectedPhotoIndex].fitMode === 'contain' && styles.cropModeButtonActive]}><ImagePlus size={14} color={photos[selectedPhotoIndex].fitMode === 'contain' ? BLUE : MUTED}/><Text style={styles.cropModeText}>Fit image</Text></Pressable></View>
          <View style={styles.cropControlRow}>
            <Pressable onPress={() => adjustSelectedPhoto('zoomOut')} style={styles.cropControlButton}><ZoomOut size={17} color={DEEP}/></Pressable>
            <View style={styles.cropZoomReadout}><Text style={styles.cropZoomLabel}>ZOOM</Text><Text style={styles.cropZoomValue}>{Math.round((photos[selectedPhotoIndex].cropZoom || 1) * 100)}%</Text></View>
            <Pressable onPress={() => adjustSelectedPhoto('zoomIn')} style={styles.cropControlButton}><ZoomIn size={17} color={DEEP}/></Pressable>
            <Pressable onPress={() => adjustSelectedPhoto('reset')} style={styles.cropResetButton}><RotateCcw size={13} color={BLUE}/><Text style={styles.cropResetText}>Reset</Text></Pressable>
          </View>
          <View style={styles.cropPositionPanel}>
            <Text style={styles.cropPositionLabel}>Geser posisi foto</Text>
            <View style={styles.cropPositionControls}>
              <View style={{ width: 38 }}/>
              <Pressable onPress={() => adjustSelectedPhoto('up')} style={styles.cropArrowButton}><ArrowUp size={16} color={DEEP}/></Pressable>
              <View style={{ width: 38 }}/>
            </View>
            <View style={styles.cropPositionControls}>
              <Pressable onPress={() => adjustSelectedPhoto('left')} style={styles.cropArrowButton}><ChevronLeft size={16} color={DEEP}/></Pressable>
              <Pressable onPress={() => adjustSelectedPhoto('down')} style={styles.cropArrowButton}><ArrowDown size={16} color={DEEP}/></Pressable>
              <Pressable onPress={() => adjustSelectedPhoto('right')} style={styles.cropArrowButton}><ChevronRight size={16} color={DEEP}/></Pressable>
            </View>
          </View>
          <Text style={styles.cropEditorHint}>Perubahan crop hanya berlaku pada frame yang dipilih. Foto asli tidak ditimpa.</Text>
        </View>
      ) : null}

      <SectionHeading title="Ubah desain" action="Semua template" onAction={() => setScreen('templates')}/>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 9 }}>{TEMPLATES.map((template) => <TemplateCard key={template.id} item={template} selected={templateId === template.id} count={mode === 'single' ? 1 : photoCount} layoutPreset={mode === 'single' ? 'single' : layoutPreset} onPress={() => { setTemplateId(template.id); setCustomFrame(null); AsyncStorage.removeItem('@posepop/custom-frame-v1').catch(() => {}); }}/>)}</ScrollView>

      {!customFrame && mode === 'strip' ? <>
        <SectionHeading title="Variasi tata letak"/>
        <View style={styles.layoutOptionRow}>{getPhotoLayoutOptions(photoCount).map((option) => <Pressable key={option.id} disabled={busy} onPress={() => changeLayoutPreset(option.id)} style={[styles.layoutOptionCard, layoutPreset === option.id && styles.layoutOptionCardActive]}><LayoutPreview count={photoCount} preset={option.id}/><Text style={[styles.layoutOptionText, layoutPreset === option.id && { color: BLUE }]}>{option.label}</Text></Pressable>)}</View>
      </> : null}

      <SectionHeading title="Stiker dekoratif"/>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{STICKERS.map((item) => <Pressable key={item} onPress={() => setSticker(item)} style={[styles.stickerChoice, sticker === item && styles.stickerChoiceActive]}><Text style={{ fontSize: 23 }}>{item}</Text></Pressable>)}</ScrollView>
      <TextInput value={caption} onChangeText={setCaption} maxLength={42} placeholder="Caption photostrip..." placeholderTextColor="#9AACC2" style={styles.captionInput}/>
      <Pressable onPress={() => setScreen('music')} style={styles.musicProjectButton}>
        <View style={styles.musicProjectIcon}><Music2 size={18} color={BLUE}/></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.musicProjectTitle}>{musicMix ? 'Soundtrack terpasang' : 'Tambahkan musik ke video'}</Text>
          <Text style={styles.musicProjectSubtitle} numberOfLines={1}>{musicMix ? `${musicMix.trackName} · ${formatMixDuration(musicMix.trimStart, musicMix.trimEnd)}` : 'Pilih audio, trim, volume, dan fade'}</Text>
        </View>
        <ChevronRight size={17} color={BLUE}/>
      </Pressable>

      <Pressable disabled={busy || photos.length === 0} onPress={openVideoStudio} style={[styles.musicProjectButton, styles.videoProjectButton, (busy || photos.length === 0) && styles.actionDisabled]}>
        <View style={[styles.musicProjectIcon, styles.videoProjectIcon]}><Film size={18} color="#FFFFFF"/></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.musicProjectTitle}>Lanjut ke Video Studio</Text>
          <Text style={styles.musicProjectSubtitle}>Animasi foto, transisi, rasio layar, dan ekspor MP4</Text>
        </View>
        <ChevronRight size={17} color={BLUE}/>
      </Pressable>
      <View style={styles.resultActions}><Pressable disabled={busy || photos.length === 0} onPress={saveToPhotos} style={[styles.primaryButton, { flex: 1 }, (busy || photos.length === 0) && { opacity: 0.5 }]}><Download size={16} color="#FFFFFF"/><Text style={styles.primaryButtonText}>{busy ? 'Memproses...' : 'Simpan HD ke Photos'}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Bagikan hasil" disabled={busy || photos.length === 0} onPress={shareResult} style={styles.shareButton}><Share2 size={20} color={BLUE}/></Pressable></View>
      <Pressable onPress={resetSession} style={styles.secondaryWideButton}><Text style={styles.secondaryWideText}>Selesai</Text></Pressable>
    </ScrollView>
  );

  const navItems = [
    { key: 'home' as Screen, icon: Camera, label: 'Home' },
    { key: 'gallery' as Screen, icon: Images, label: 'Album' },
    { key: 'templates' as Screen, icon: LayoutGrid, label: 'Template' },
    { key: 'poses' as Screen, icon: PersonStanding, label: 'Pose' },
    { key: 'music' as Screen, icon: Music2, label: 'Musik' },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#F4F7FC" />
      <View style={styles.app}>
        {screen === 'home' ? renderHome() : null}
        {screen === 'setup' ? renderSetup() : null}
        {screen === 'poseSetup' ? renderPoseSetup() : null}
        {screen === 'captureSetup' ? renderCaptureSetup() : null}
        {screen === 'camera' ? renderCamera() : null}
        {screen === 'templates' ? renderTemplates() : null}
        {screen === 'poses' ? renderPoses() : null}
        {screen === 'gallery' ? renderGallery() : null}
        {screen === 'review' ? renderReview() : null}
        {screen === 'result' ? renderResult() : null}
        {screen === 'faceAR' ? renderFaceAR() : null}
        {screen === 'bodyAR' ? renderBodyAR() : null}
        {screen === 'music' ? <MusicStudio initialConfig={musicMix} onApply={(config) => setMusicMix(config)} onBack={() => setScreen(photos.length > 0 ? 'result' : 'home')}/> : null}
        {screen === 'video' ? <VideoStudio photos={photos.map((photo) => ({ id: photo.id, uri: photo.uri }))} endCardUri={videoPosterUri} musicMix={musicMix} filterId="none" filterIntensity={0} onBack={() => setScreen('result')}/> : null}
        {screen !== 'result' && screen !== 'review' && screen !== 'faceAR' && screen !== 'bodyAR' && screen !== 'music' && screen !== 'video' && screen !== 'camera' && screen !== 'setup' && screen !== 'poseSetup' && screen !== 'captureSetup' ? <View pointerEvents={busy ? 'none' : 'auto'} style={[styles.bottomNav, busy && styles.actionDisabled]}>{navItems.map((item) => { const NavIcon = item.icon; const active = screen === item.key; return <Pressable key={item.key} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => setScreen(item.key)} style={styles.navItem}><View style={[styles.navIconWrap, active && styles.navIconActive]}><NavIcon size={20} color={active ? BLUE : '#94A5BA'} strokeWidth={active ? 2.35 : 1.8}/></View><Text style={[styles.navLabel, active && styles.navLabelActive]}>{item.label}</Text></Pressable>; })}</View> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F4F7FC' },
  app: { flex: 1, backgroundColor: '#F4F7FC' },
  cameraScroll: { flex: 1 },
  cameraScrollContent: { flexGrow: 1 },
  homeTabletContent: { paddingHorizontal: 30, paddingTop: 20, maxWidth: 1100, alignSelf: 'center', width: '100%' },
  homeHeader: { minHeight: 62, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  homeHeaderBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 18, backgroundColor: '#FFF5FA', borderWidth: 1, borderColor: '#F4D8E5', paddingHorizontal: 10, paddingVertical: 7 },
  homeHeaderBadgeText: { color: '#A45F7F', fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  homeHero: { minHeight: 196, borderRadius: 25, backgroundColor: '#E6F0FF', borderWidth: 1, borderColor: '#D3E3F8', padding: 18, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', marginBottom: 20 },
  homeHeroTablet: { minHeight: 230, padding: 26 },
  homeHeroEyebrow: { color: '#6F91BC', fontSize: 8, fontWeight: '900', letterSpacing: 1.4 },
  homeHeroTitle: { color: '#243D63', fontSize: 23, lineHeight: 28, fontWeight: '900', maxWidth: 300, marginTop: 8 },
  homeHeroText: { color: '#6D829E', fontSize: 10, lineHeight: 16, maxWidth: 330, marginTop: 7, marginBottom: 14 },
  homeStartButton: { minHeight: 43, alignSelf: 'flex-start', borderRadius: 15, backgroundColor: BLUE, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  homeStartText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  homeHeroArt: { width: 118, height: 135, alignItems: 'center', justifyContent: 'center' },
  homePolaroid: { width: 92, height: 112, borderRadius: 13, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D4DDF0', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '9deg' }], gap: 6 },
  homeSparkleOne: { position: 'absolute', top: 4, right: 3 },
  homeSparkleTwo: { position: 'absolute', bottom: 7, left: 3 },
  homeSectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 5, marginBottom: 10 },
  homeSectionTitle: { color: DEEP, fontSize: 14, fontWeight: '900' },
  homeSectionHint: { color: MUTED, fontSize: 8, fontWeight: '700' },
  homeToolGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 16 },
  homeToolCard: { width: '31.5%', minHeight: 105, borderRadius: 17, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EBF5', padding: 9, alignItems: 'flex-start', justifyContent: 'center', gap: 5 },
  homeToolIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#EEF5FF', alignItems: 'center', justifyContent: 'center' },
  homeToolTitle: { color: DEEP, fontSize: 9, fontWeight: '900' },
  homeToolNote: { color: MUTED, fontSize: 7, fontWeight: '600' },
  homeQuickCard: { minHeight: 66, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5ECF5', padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 9 },
  homeQuickIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#EEF5FF', alignItems: 'center', justifyContent: 'center' },
  homeQuickTitle: { color: DEEP, fontSize: 10, fontWeight: '900' },
  homeQuickNote: { color: MUTED, fontSize: 8, lineHeight: 12, marginTop: 3 },
  wizardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  wizardProgress: { height: 5, flexDirection: 'row', gap: 5, marginBottom: 17 },
  wizardProgressActive: { flex: 1, backgroundColor: BLUE, borderRadius: 5 },
  wizardProgressInactive: { flex: 1, backgroundColor: '#DFE7F2', borderRadius: 5 },
  poseFrameTabs: { gap: 8, paddingVertical: 10, paddingBottom: 14 },
  poseFrameTab: { width: 125, minHeight: 54, borderRadius: 13, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EBF5', padding: 9 },
  poseFrameTabActive: { borderColor: BLUE, backgroundColor: '#EEF5FF' },
  poseFrameTabTitle: { color: MUTED, fontSize: 8, fontWeight: '900' },
  poseFrameTabTitleActive: { color: BLUE },
  poseFrameTabSub: { color: DEEP, fontSize: 8, fontWeight: '700', marginTop: 4 },
  groupPosePreview: { minHeight: 110, borderRadius: 17, backgroundColor: '#F4F7FC', padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  groupPosePreviewImage: { width: 105, height: 98 },
  groupPosePreviewName: { color: DEEP, fontSize: 11, fontWeight: '900' },
  groupPosePreviewHint: { color: MUTED, fontSize: 9, lineHeight: 14, marginTop: 4 },
  groupPoseGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 14 },
  groupPoseCard: { width: '31.5%', minHeight: 168, borderRadius: 15, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EBF5', padding: 7, alignItems: 'center', position: 'relative' },
  groupPoseCardActive: { borderColor: BLUE, backgroundColor: '#F3F8FF' },
  groupPoseThumb: { width: '100%', height: 112 },
  groupPoseName: { color: DEEP, fontSize: 8, fontWeight: '900', marginTop: 2 },
  groupPoseHint: { color: MUTED, fontSize: 7, lineHeight: 10, textAlign: 'center', marginTop: 3 },
  wizardActionRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 8 },
  filterSetupGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 },
  filterSetupCard: { width: '23.5%', minHeight: 58, borderRadius: 12, borderWidth: 1, borderColor: '#E5ECF5', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', gap: 4 },
  filterSetupCardActive: { borderColor: BLUE, backgroundColor: '#EFF6FF' },
  filterSetupText: { color: MUTED, fontSize: 8, fontWeight: '800' },
  faceQuickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 10 },
  faceQuickChip: { minHeight: 34, width: '31.5%', borderRadius: 12, borderWidth: 1, borderColor: '#E4EBF4', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 5 },
  faceQuickChipActive: { borderColor: BLUE, backgroundColor: '#EEF5FF' },
  faceQuickChipText: { color: MUTED, fontSize: 7, fontWeight: '800' },
  customFrameImportButton: { minHeight: 68, borderRadius: 17, padding: 10, backgroundColor: '#F5F8FF', borderWidth: 1, borderColor: '#DCE8F9', flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 13 },
  customFrameImportTitle: { color: DEEP, fontSize: 10, fontWeight: '900' },
  customFrameImportNote: { color: MUTED, fontSize: 8, marginTop: 4 },
  customFrameActiveNote: { borderRadius: 15, backgroundColor: '#F0FAF5', borderWidth: 1, borderColor: '#D6EEE2', padding: 11, flexDirection: 'row', gap: 9, alignItems: 'center', marginBottom: 14 },
  customFrameActiveTitle: { color: '#287A58', fontSize: 9, fontWeight: '900' },
  customFrameActiveText: { color: '#5D8976', fontSize: 8, lineHeight: 12, marginTop: 3 },
  cameraHeader: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10 },
  brandBlock: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  brandMark: { width: 43, height: 43, borderRadius: 15, backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center', shadowColor: BLUE, shadowOpacity: 0.18, shadowRadius: 9, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  brandCopy: { flex: 1, gap: 1 },
  brandTitleAccent: { color: '#80B5F7', fontWeight: '800' },
  headerActions: { flexDirection: 'row', gap: 8 },
  captureModeBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 11 },
  captureModeSegment: { flex: 1, flexDirection: 'row', gap: 4, padding: 4, borderRadius: 17, backgroundColor: '#EAF0F8' },
  frameCountButton: { minHeight: 42, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4EBF4', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 5 },
  frameCountText: { color: DEEP, fontSize: 10, fontWeight: '800' },
  cameraTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 9 },
  brandEyebrow: { color: '#91A2B7', fontSize: 8, fontWeight: '900', letterSpacing: 1.35 },
  brandTitle: { color: DEEP, fontSize: 21, fontWeight: '900', letterSpacing: -0.55 },
  topIcon: { width: 44, height: 44, borderRadius: 16, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E5ECF5' },
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 11 },
  pill: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 13, borderWidth: 1, borderColor: '#E5ECF5', paddingHorizontal: 12, paddingVertical: 9 },
  pillIconWrap: { alignItems: 'center', justifyContent: 'center' },
  pressedSurface: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  pillActive: { backgroundColor: '#FFFFFF', borderColor: '#78ADF0', shadowColor: '#5B9AF2', shadowOpacity: 0.10, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  pillIcon: { fontSize: 11 },
  pillText: { color: '#8495AA', fontSize: 10, fontWeight: '800' },
  pillTextActive: { color: '#2675D8' },
  viewfinder: { flex: 1, minHeight: 280, maxHeight: 560, backgroundColor: '#B7C7D9', borderRadius: 27, overflow: 'hidden', position: 'relative', borderWidth: 3, borderColor: '#FFFFFF', shadowColor: '#274B76', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  permissionBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#EDF5FF' },
  permissionIcon: { width: 66, height: 66, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCEBFA', alignItems: 'center', justifyContent: 'center' },
  permissionTitle: { color: DEEP, fontWeight: '900', fontSize: 15, marginTop: 12 },
  permissionText: { color: MUTED, fontSize: 10, textAlign: 'center', marginTop: 6, lineHeight: 15 },
  viewfinderCorners: { ...StyleSheet.absoluteFillObject, padding: 16 },
  corner: { width: 23, height: 23, borderColor: 'rgba(255,255,255,0.88)', position: 'absolute' },
  cornerTL: { top: 16, left: 16, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 8 },
  cornerTR: { top: 16, right: 16, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 8 },
  cornerBL: { bottom: 16, left: 16, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 8 },
  cornerBR: { bottom: 16, right: 16, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 8 },
  faceFxStatusBadge: { position: 'absolute', left: 12, top: 50, zIndex: 5, borderRadius: 11, backgroundColor: 'rgba(22,34,55,0.70)', paddingHorizontal: 9, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 6 },
  faceFxStatusText: { color: '#FFFFFF', fontSize: 7, fontWeight: '900', letterSpacing: 0.5 },
  viewfinderTopRow: { position: 'absolute', top: 14, left: 14, right: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  viewfinderTopBadge: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(23,39,60,0.58)', borderRadius: 18, paddingHorizontal: 11, paddingVertical: 8 },
  timerBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(23,39,60,0.58)', borderRadius: 18, paddingHorizontal: 10, paddingVertical: 8 },
  liveDotSmall: { width: 6, height: 6, borderRadius: 5, backgroundColor: '#79E2B2' },
  viewfinderBadgeText: { color: '#FFFFFF', fontSize: 9, letterSpacing: 1, fontWeight: '900' },
  singleGuide: { position: 'absolute', alignSelf: 'center', width: '69%', height: '85%', bottom: 0 },
  customGuide: { position: 'absolute', alignSelf: 'center', width: '80%', height: '88%', bottom: 0 },
  duoGuide: { position: 'absolute', bottom: 0, alignSelf: 'center', height: '83%', width: '95%', flexDirection: 'row' },
  duoFigureLeft: { width: '50%', height: '100%' },
  duoFigureRight: { width: '50%', height: '100%' },
  groupGuide: { position: 'absolute', bottom: 0, alignSelf: 'center', width: '98%', height: '88%' },
  countdownOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(18,35,57,0.25)' },
  countdownText: { color: '#FFFFFF', fontSize: 90, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.2)', textShadowRadius: 12 },
  zoomRow: { position: 'absolute', bottom: 16, alignSelf: 'center', flexDirection: 'row', backgroundColor: 'rgba(26,38,57,0.58)', borderRadius: 22, padding: 4, gap: 2 },
  zoomButton: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 18 },
  zoomActive: { backgroundColor: '#FFFFFF' },
  zoomText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  zoomTextActive: { color: BLUE },
  captureProgressRow: { position: 'absolute', top: 52, alignSelf: 'center', flexDirection: 'row', gap: 5 },
  progressDot: { width: 8, height: 8, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.45)' },
  progressDotDone: { backgroundColor: '#FFFFFF' },
  cameraControls: { height: 82, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 30 },
  cameraSideAction: { minWidth: 65, alignItems: 'center', justifyContent: 'center', gap: 5 },
  cameraSideIcon: { width: 42, height: 42, borderRadius: 15, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5ECF5', alignItems: 'center', justifyContent: 'center' },
  cameraSideLabel: { color: '#778BA4', fontSize: 9, fontWeight: '800' },
  sideControl: { width: 57, alignItems: 'center', gap: 3 },
  sideControlLabel: { color: '#7389A7', fontSize: 9, fontWeight: '800' },
  shutterOuter: { width: 72, height: 72, borderRadius: 40, backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#8ABAF6', alignItems: 'center', justifyContent: 'center', shadowColor: BLUE, shadowOpacity: 0.20, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 5 },
  shutterBusy: { opacity: 0.52 },
  shutterInner: { width: 52, height: 52, borderRadius: 30, backgroundColor: BLUE, borderWidth: 4, borderColor: '#DCEBFF' },
  quickPanel: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 12, marginBottom: 7, borderWidth: 1, borderColor: '#E5ECF5', shadowColor: '#24476D', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  quickPanelTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  quickPanelSubtitle: { color: MUTED, fontSize: 8, marginTop: 3 },
  quickPanelLink: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  quickToolsRow: { gap: 9, paddingRight: 4 },
  quickPanelTitle: { color: DEEP, fontSize: 12, fontWeight: '900', letterSpacing: -0.1 },
  miniTool: { backgroundColor: '#F6F9FE', borderRadius: 14, minWidth: 76, paddingHorizontal: 9, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: '#EDF2F8' },
  miniToolIconWrap: { width: 34, height: 34, borderRadius: 12, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center' },
  miniToolIcon: { fontSize: 17 },
  miniToolText: { color: '#617894', fontSize: 8, fontWeight: '800', marginTop: 6 },
  bottomNav: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E7EDF5', paddingTop: 8, paddingBottom: Platform.OS === 'ios' ? 5 : 9 },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 49 },
  navIconWrap: { width: 45, height: 30, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  navIconActive: { backgroundColor: '#EAF3FF' },
  navIcon: { fontSize: 20, color: '#96A9C2', fontWeight: '700' },
  navIconTextActive: { color: BLUE },
  navLabel: { color: '#92A1B4', fontSize: 9, fontWeight: '700', letterSpacing: 0.1 },
  navLabelActive: { color: BLUE, fontWeight: '900' },
  pageContent: { paddingHorizontal: 19, paddingTop: 20, paddingBottom: 26 },
  pageTitle: { fontSize: 26, color: DEEP, fontWeight: '900', letterSpacing: -0.65 },
  pageSubtitle: { fontSize: 11, color: MUTED, lineHeight: 17, marginTop: 6, marginBottom: 18 },
  countPanel: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, marginBottom: 17, borderWidth: 1, borderColor: '#E5ECF5' },
  panelHeading: { color: DEEP, fontSize: 13, fontWeight: '900', marginBottom: 12, letterSpacing: -0.15 },
  countRow: { flexDirection: 'row', gap: 8 },
  countButton: { flex: 1, minHeight: 57, borderRadius: 13, borderWidth: 1, borderColor: '#E5EEF9', backgroundColor: '#F7FAFF', alignItems: 'center', justifyContent: 'center' },
  countButtonActive: { borderColor: BLUE, backgroundColor: '#E5F1FF' },
  countNumber: { color: '#6F88A8', fontSize: 17, fontWeight: '900' },
  countCaption: { color: '#94A6BD', fontSize: 8, fontWeight: '700' },
  countNumberActive: { color: BLUE },
  helpCaption: { color: '#93A5BD', fontSize: 9, lineHeight: 14, marginTop: 9 },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, marginBottom: 11 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  sectionHeadingText: { color: DEEP, fontSize: 13, fontWeight: '900' },
  link: { color: BLUE, fontSize: 10, fontWeight: '900' },
  templateGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  templateSelected: { borderWidth: 2.5 },
  templateMiniStrip: { width: 56, minHeight: 94, borderRadius: 6, borderWidth: 2, alignItems: 'center', padding: 5 },
  templateName: { fontSize: 9, fontWeight: '900', marginTop: 7 },
  selectedMark: { position: 'absolute', top: 5, right: 5, backgroundColor: BLUE, width: 18, height: 18, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  captionInput: { backgroundColor: '#F5F9FF', borderWidth: 1, borderColor: '#E4EDF8', borderRadius: 13, color: DEEP, paddingHorizontal: 13, minHeight: 45, fontSize: 11, marginTop: 10 },
  primaryButton: { backgroundColor: BLUE, borderRadius: 15, minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, marginTop: 10, shadowColor: BLUE, shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', letterSpacing: 0.1 },
  posePreviewCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 13, borderWidth: 1, borderColor: '#E6EFF9', marginBottom: 17 },
  posePreviewFigure: { width: 112, height: 168, backgroundColor: '#EDF5FF', borderRadius: 15, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  posePreviewImage: { width: '100%', height: '100%' },
  duoPreviewImage: { flex: 1, height: '100%' },
  posePreviewName: { color: DEEP, fontSize: 13, fontWeight: '900' },
  posePreviewHint: { color: MUTED, fontSize: 9, lineHeight: 15, marginTop: 6 },
  poseGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 15 },
  poseCardActive: { borderColor: BLUE, backgroundColor: '#EEF6FF' },
  poseThumb: { width: '100%', height: 116, borderRadius: 11, backgroundColor: '#F2F7FF', overflow: 'hidden' },
  poseThumbImage: { width: '100%', height: '100%' },
  poseName: { color: DEEP, fontSize: 8, fontWeight: '800', marginTop: 7, textAlign: 'center' },
  opacityButton: { flex: 1, minHeight: 42, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7EFF9', alignItems: 'center', justifyContent: 'center' },
  opacityLabel: { color: '#7186A3', fontSize: 10, fontWeight: '800' },
  infoNote: { backgroundColor: '#EAF4FF', borderRadius: 15, padding: 12, flexDirection: 'row', gap: 9, marginTop: 15, marginBottom: 8 },
  infoNoteText: { color: '#6C83A0', fontSize: 9, lineHeight: 15, flex: 1 },
  emptyTitle: { color: DEEP, fontSize: 14, fontWeight: '900', marginTop: 10 },
  savedGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  savedCard: { width: '48%', backgroundColor: '#FFFFFF', borderRadius: 15, padding: 8, borderWidth: 1, borderColor: '#E8F0FB' },
  savedImage: { width: '100%', height: 170, borderRadius: 10, backgroundColor: '#EAF2FC' },
  savedTitle: { color: DEEP, fontWeight: '900', fontSize: 10, marginTop: 7 },
  savedDate: { color: MUTED, fontSize: 8, marginTop: 3 },
  resultPage: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 26 },
  resultHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  backButton: { width: 42, height: 42, borderRadius: 15, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E5ECF5' },
  stripStage: { backgroundColor: '#EAF3FF', borderRadius: 22, padding: 15, alignItems: 'center', marginBottom: 14 },
  exportStrip: { width: 245, alignItems: 'center', paddingHorizontal: 12, paddingTop: 14, paddingBottom: 12, borderWidth: 5, borderRadius: 9 },
  stripTopDecoration: { fontSize: 13, letterSpacing: 3, fontWeight: '900' },
  stripTopTitle: { fontSize: 10, fontWeight: '900', marginTop: 4, marginBottom: 9, letterSpacing: 0.6 },
  exportPhotoFrame: { width: '100%', padding: 5, borderWidth: 2, marginBottom: 7, borderRadius: 5 },
  photoTile: { width: '100%', backgroundColor: '#CDD9E8', borderRadius: 2, overflow: 'hidden', position: 'relative' },
  photoSticker: { position: 'absolute', right: 5, top: 3, color: '#FFFFFF', fontSize: 23, textShadowColor: 'rgba(0,0,0,0.18)', textShadowRadius: 3 },
  frameNumber: { position: 'absolute', bottom: 3, right: 6, fontSize: 7, fontWeight: '900' },
  stripCaption: { fontSize: 11, fontWeight: '900', marginTop: 3, letterSpacing: 0.3 },
  stripDate: { fontSize: 6, fontWeight: '800', marginTop: 5, letterSpacing: 0.7 },
  stripBottomDecoration: { fontSize: 11, marginTop: 8, letterSpacing: 4 },
  incompleteNote: { backgroundColor: '#FFF7E6', borderRadius: 13, padding: 11, marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  filterChip: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6EEF8', borderRadius: 13, paddingVertical: 9, paddingHorizontal: 13, alignItems: 'center', gap: 4, minWidth: 66 },
  filterChipActive: { backgroundColor: '#E7F2FF', borderColor: BLUE },
  filterChipLabel: { color: '#7186A3', fontSize: 9, fontWeight: '800' },
  stickerChoice: { width: 48, height: 47, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E7EFF8' },
  stickerChoiceActive: { backgroundColor: '#E9F3FF', borderColor: BLUE, borderWidth: 2 },
  intensityPanel: { backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#E7EFF9', padding: 12, marginTop: 9 },
  intensityTitle: { color: DEEP, fontSize: 10, fontWeight: '900' },
  intensityValue: { color: BLUE, fontSize: 10, fontWeight: '900' },
  intensityChoices: { flexDirection: 'row', gap: 7, marginTop: 10 },
  intensityChoice: { flex: 1, backgroundColor: '#F2F7FE', borderWidth: 1, borderColor: '#E4EDF8', borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  intensityChoiceActive: { backgroundColor: '#E6F2FF', borderColor: BLUE },
  intensityChoiceText: { color: '#8093AC', fontSize: 9, fontWeight: '800' },
  resultActions: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 8 },
  shareButton: { width: 50, height: 50, backgroundColor: '#EAF3FF', borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 10, borderWidth: 1, borderColor: '#DCEBFB' },
  secondaryWideButton: { minHeight: 43, borderRadius: 14, borderWidth: 1, borderColor: '#B7D5F9', alignItems: 'center', justifyContent: 'center', marginTop: 9 },
  secondaryWideText: { color: BLUE, fontSize: 11, fontWeight: '900' },

  camera3DGuideWrap: { position: 'absolute', left: 8, bottom: 50, width: 112, height: 210, borderRadius: 15, overflow: 'hidden', backgroundColor: 'rgba(225,239,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  camera3DGuide: { width: '100%', height: '100%', backgroundColor: 'transparent' },
  pose3DCard: { minHeight: 245, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 10, flexDirection: 'row', gap: 12, borderWidth: 1, borderColor: '#E6EFF9', marginBottom: 14 },
  pose3DViewer: { width: 150, height: 225, borderRadius: 15, overflow: 'hidden' },
  pose3DFallback: { width: 150, height: 225, borderRadius: 15, overflow: 'hidden', backgroundColor: '#EDF5FF' },
  nativeRequiredBadge: { position: 'absolute', bottom: 6, left: 5, right: 5, padding: 5, borderRadius: 8, backgroundColor: 'rgba(32,65,104,0.75)' },
  nativeRequiredText: { color: '#FFFFFF', fontSize: 7, fontWeight: '800', textAlign: 'center' },
  pose3DHint: { color: BLUE, fontSize: 9, fontWeight: '800', lineHeight: 14, marginTop: 10 },
  arPage: { padding: 16, paddingBottom: 30 },
  arHeader: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 10 },
  arCameraFrame: { height: 440, borderRadius: 23, overflow: 'hidden', backgroundColor: '#DDEBFA', borderWidth: 3, borderColor: '#FFFFFF' },
  bodyCameraFrame: { height: 500, borderRadius: 23, overflow: 'hidden', backgroundColor: '#DDEBFA', borderWidth: 3, borderColor: '#FFFFFF' },
  arNativeView: { width: '100%', height: '100%' },
  arUnavailable: { flex: 1, backgroundColor: '#EAF3FF', justifyContent: 'center', alignItems: 'center', padding: 25 },
  arUnavailableTitle: { color: DEEP, fontSize: 17, fontWeight: '900', marginTop: 12 },
  arUnavailableText: { color: MUTED, fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 7 },
  arStatusPill: { color: BLUE, backgroundColor: '#FFFFFF', overflow: 'hidden', borderRadius: 15, paddingHorizontal: 12, paddingVertical: 7, fontSize: 9, fontWeight: '900', marginTop: 13 },
  arLiveBadge: { position: 'absolute', left: 12, top: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(18,35,57,0.65)', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  liveDot: { width: 7, height: 7, backgroundColor: '#57E6A2', borderRadius: 5 },
  arLiveText: { color: '#FFFFFF', fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  arInfoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  arStatusText: { color: BLUE, fontSize: 10, fontWeight: '900' },
  arPrivacyText: { color: MUTED, fontSize: 9 },
  faceEffectGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 13 },
  faceEffectCardActive: { borderColor: BLUE, borderWidth: 2, backgroundColor: '#EEF6FF' },
  faceEffectIcon: { fontSize: 27 },
  faceEffectName: { color: DEEP, fontSize: 10, fontWeight: '900', marginTop: 5 },
  faceEffectNote: { color: MUTED, fontSize: 7, textAlign: 'center', marginTop: 4, lineHeight: 11 },

  faceEffectIconWrap: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#F3F7FC', alignItems: 'center', justifyContent: 'center' },
  faceEffectIconWrapActive: { backgroundColor: '#E7F2FF' },
  statusInline: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveDotBlue: { width: 7, height: 7, borderRadius: 6, backgroundColor: '#53B58A' },

  screenTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 7 },
  screenTitleIcon: { width: 47, height: 47, borderRadius: 16, backgroundColor: '#E8F2FF', borderWidth: 1, borderColor: '#DDEBFA', alignItems: 'center', justifyContent: 'center' },
  pageEyebrow: { color: '#93A3B6', fontSize: 8, fontWeight: '900', letterSpacing: 1.2, marginTop: 3 },

  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  templateCard: { width: '31.4%', minHeight: 151, borderRadius: 17, padding: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', shadowColor: '#3D5F84', shadowOpacity: 0.045, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  poseCard: { width: '31.4%', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 8, borderWidth: 1.5, borderColor: '#E6EDF6', alignItems: 'center', shadowColor: '#3D5F84', shadowOpacity: 0.04, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  faceEffectCard: { width: '31.5%', minHeight: 112, backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#E6EDF6', padding: 10, alignItems: 'center', justifyContent: 'center', gap: 2 },
  emptyBox: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 30, alignItems: 'center', marginTop: 20, borderWidth: 1, borderColor: '#E5ECF5' },

  faceModeSwitch: { flexDirection: 'row', backgroundColor: '#EAF1FA', padding: 4, borderRadius: 15, gap: 4, marginTop: 5, marginBottom: 15 },
  faceModeOption: { flex: 1, minHeight: 42, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  faceModeOptionActive: { backgroundColor: '#FFFFFF', shadowColor: '#466A94', shadowOpacity: 0.08, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  faceModeText: { color: MUTED, fontSize: 10, fontWeight: '800' },
  faceModeTextActive: { color: BLUE },
  faceModeBadge: { position: 'absolute', right: 12, top: 12, backgroundColor: 'rgba(26,43,66,0.58)', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 6 },
  faceModeBadgeText: { color: '#FFFFFF', fontSize: 7, letterSpacing: 0.8, fontWeight: '900' },
  liveDotTracking: { backgroundColor: '#42C58B' },
  faceCatalogHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2, marginBottom: 10 },
  faceCatalogSub: { fontSize: 8, color: MUTED, marginTop: 4 },
  favoriteFilterButton: { flexDirection: 'row', gap: 5, alignItems: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5ECF5', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 7 },
  favoriteFilterText: { color: MUTED, fontSize: 9, fontWeight: '800' },
  faceCategoryRow: { gap: 7, paddingBottom: 11 },
  faceCategoryChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: '#E5ECF5', backgroundColor: '#FFFFFF' },
  faceCategoryChipActive: { borderColor: '#A8CCF6', backgroundColor: '#EAF3FF' },
  faceCategoryText: { color: MUTED, fontSize: 9, fontWeight: '800' },
  faceCategoryTextActive: { color: BLUE },
  faceEffectSelect: { alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 105, paddingHorizontal: 4, paddingTop: 9, paddingBottom: 5 },
  faceSelectedMark: { position: 'absolute', right: 2, top: 2, width: 17, height: 17, borderRadius: 9, backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center' },
  faceFavoriteButton: { position: 'absolute', right: 6, bottom: 5, width: 27, height: 27, borderRadius: 10, backgroundColor: '#F5F8FC', alignItems: 'center', justifyContent: 'center' },
  faceStrengthPanel: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5ECF5', padding: 13, marginTop: 3, marginBottom: 10 },
  faceEmptyFavorites: { backgroundColor: '#FFFFFF', borderRadius: 17, alignItems: 'center', justifyContent: 'center', padding: 25, borderWidth: 1, borderColor: '#E5ECF5', marginBottom: 12 },
  faceEmptyTitle: { color: DEEP, fontSize: 12, fontWeight: '900', marginTop: 9 },
  faceEmptyNote: { color: MUTED, fontSize: 9, textAlign: 'center', lineHeight: 14, marginTop: 4 },
  faceStatusMessage: { color: '#9A6372', fontSize: 9, lineHeight: 14, backgroundColor: '#FFF1F5', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7, marginBottom: 8 },

  captureFlowRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -3, marginBottom: 8, paddingHorizontal: 2 },
  captureFlowLabel: { color: DEEP, fontSize: 9, fontWeight: '900' },
  captureFlowOptions: { flexDirection: 'row', backgroundColor: '#EAF0F8', borderRadius: 13, padding: 3, gap: 3 },
  captureFlowOption: { minHeight: 30, paddingHorizontal: 9, borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 5 },
  captureFlowOptionActive: { backgroundColor: '#FFFFFF', shadowColor: '#24476D', shadowOpacity: 0.08, shadowRadius: 4, elevation: 1 },
  captureFlowOptionText: { color: MUTED, fontSize: 8, fontWeight: '800' },
  captureFlowOptionTextActive: { color: BLUE },
  captureFlowHint: { flex: 1, color: MUTED, fontSize: 8, textAlign: 'right' },
  countdownEyebrow: { color: '#FFFFFF', fontSize: 11, fontWeight: '900', letterSpacing: 2, marginBottom: 3 },
  countdownSubtext: { color: 'rgba(255,255,255,0.82)', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  sequenceStatus: { position: 'absolute', left: 12, right: 12, bottom: 60, minHeight: 39, borderRadius: 14, backgroundColor: 'rgba(21,37,58,0.78)', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 7 },
  sequenceStatusDot: { width: 7, height: 7, borderRadius: 5, backgroundColor: '#7FE3B3' },
  sequenceStatusText: { flex: 1, color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  sequenceCancel: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.18)' },
  sequenceCancelText: { color: '#FFFFFF', fontSize: 8, fontWeight: '900' },
  captureHintBadge: { position: 'absolute', alignSelf: 'center', bottom: 60, maxWidth: '88%', borderRadius: 14, backgroundColor: 'rgba(21,37,58,0.68)', paddingHorizontal: 12, paddingVertical: 8 },
  captureHintText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800', textAlign: 'center' },
  cameraSideDisabled: { opacity: 0.55 },
  reviewPage: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 28 },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  reviewCountBadge: { minWidth: 48, height: 35, paddingHorizontal: 10, borderRadius: 12, backgroundColor: '#E6F1FF', alignItems: 'center', justifyContent: 'center' },
  reviewCountText: { color: BLUE, fontSize: 11, fontWeight: '900' },
  reviewHero: { backgroundColor: '#E7EFF9', borderRadius: 22, padding: 9, borderWidth: 1, borderColor: '#E1EAF5', overflow: 'hidden' },
  reviewHeroImage: { width: '100%', height: 370, borderRadius: 15, backgroundColor: '#D6E1EF' },
  reviewHeroMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, paddingTop: 9, paddingBottom: 2 },
  reviewFrameLabel: { color: DEEP, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  reviewSourceLabel: { color: MUTED, fontSize: 8, fontWeight: '700' },
  reviewActionRow: { flexDirection: 'row', gap: 9, marginTop: 10 },
  reviewActionButton: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#FFFFFF', borderRadius: 13, borderWidth: 1, borderColor: '#DDEAF8' },
  reviewActionText: { color: BLUE, fontSize: 10, fontWeight: '900' },
  reviewDeleteButton: { borderColor: '#F1D9DE', backgroundColor: '#FFF9FA' },
  reviewDeleteText: { color: '#C56573', fontSize: 10, fontWeight: '900' },
  actionDisabled: { opacity: 0.4 },
  reviewThumbsRow: { gap: 9, paddingVertical: 2, paddingRight: 4 },
  reviewThumbCard: { width: 76, padding: 4, borderRadius: 13, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E3EBF5' },
  reviewThumbCardActive: { borderColor: BLUE, backgroundColor: '#EBF4FF' },
  reviewThumbImage: { width: 66, height: 76, borderRadius: 9, backgroundColor: '#E3EAF3' },
  reviewThumbLabel: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 3, paddingTop: 5 },
  reviewThumbNumber: { color: MUTED, fontSize: 8, fontWeight: '900' },
  reviewThumbNumberActive: { color: BLUE },
  reviewAddFrame: { width: 86, height: 111, borderRadius: 13, borderWidth: 1, borderStyle: 'dashed', borderColor: '#A8C8EE', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#F7FAFF' },
  reviewAddText: { color: BLUE, fontSize: 8, fontWeight: '900' },
  reviewProgressPanel: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E5ECF5', padding: 13, marginTop: 16 },
  reviewProgressTitle: { color: DEEP, fontSize: 10, fontWeight: '900' },
  reviewProgressValue: { color: BLUE, fontSize: 9, fontWeight: '900' },
  reviewProgressTrack: { height: 7, backgroundColor: '#EAF0F8', borderRadius: 5, overflow: 'hidden', marginTop: 9 },
  reviewProgressFill: { height: 7, backgroundColor: BLUE, borderRadius: 5 },

  templateCountBadge: { paddingHorizontal: 9, paddingVertical: 7, borderRadius: 11, backgroundColor: '#E8F2FF', borderWidth: 1, borderColor: '#D7E8FA' },
  templateCountBadgeText: { color: BLUE, fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  templateCategoryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 9 },
  templateCountText: { color: MUTED, fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  templateCategoryRow: { gap: 7, paddingBottom: 12 },
  templateCategoryChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 9, borderRadius: 16, borderWidth: 1, borderColor: '#E3EAF3', backgroundColor: '#FFFFFF' },
  templateCategoryChipActive: { backgroundColor: '#E8F2FF', borderColor: '#A9C9EE' },
  templateCategoryText: { color: MUTED, fontSize: 9, fontWeight: '800' },
  templateCategoryTextActive: { color: BLUE },
  templateMiniHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, marginBottom: 3 },
  templateMiniOverline: { fontSize: 4.5, fontWeight: '900', letterSpacing: 0.4, maxWidth: 58 },
  templateMiniTitle: { fontSize: 7, fontWeight: '900', textAlign: 'center', marginBottom: 4 },
  templateMiniGrid: { flex: 1, width: '100%', flexWrap: 'wrap', justifyContent: 'center', gap: 2, alignContent: 'center' },
  templateMiniPhoto: { borderWidth: 1, borderRadius: 2 },
  templateMiniFooter: { width: '68%', height: 3, borderRadius: 2, marginTop: 4 },
  templateSubtitle: { fontSize: 7, fontWeight: '600', marginTop: 3, textAlign: 'center' },
  templateLayerNote: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 15, backgroundColor: '#EAF3FF', borderWidth: 1, borderColor: '#DCEAF9', marginTop: 2, marginBottom: 12 },
  templateLayerNoteIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  templateLayerNoteTitle: { color: DEEP, fontSize: 10, fontWeight: '900', marginBottom: 3 },
  templateLayerNoteText: { color: MUTED, fontSize: 8, lineHeight: 13 },
  templateMiniPreviewPanel: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 12, borderWidth: 1, borderColor: '#E4EBF4', marginBottom: 13 },
  templateCanvasPreview: { alignItems: 'center', marginTop: 8, backgroundColor: '#F1F5FA', borderRadius: 13, padding: 8, overflow: 'hidden' },
  previewFrameCount: { color: BLUE, fontSize: 8, fontWeight: '900' },
  previewCanvasMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  previewCanvasMetaText: { color: MUTED, fontSize: 8, fontWeight: '700' },
  editorFrameRow: { gap: 8, paddingBottom: 9 },
  editorFrameCard: { width: 78, padding: 4, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E2EAF4' },
  editorFrameCardActive: { borderColor: BLUE, backgroundColor: '#EAF3FF' },
  editorFrameThumb: { width: 68, height: 76, borderRadius: 8, backgroundColor: '#DDE7F2' },
  editorFrameMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 5, paddingHorizontal: 2 },
  editorFrameNumber: { color: MUTED, fontSize: 7, fontWeight: '900' },
  cropEditorPanel: { backgroundColor: '#FFFFFF', borderRadius: 17, padding: 12, borderWidth: 1, borderColor: '#E2EAF4', marginBottom: 13 },
  cropEditorTitle: { color: DEEP, fontSize: 10, fontWeight: '900' },
  replaceFrameButton: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 7, borderRadius: 10, backgroundColor: '#EAF3FF' },
  replaceFrameText: { color: BLUE, fontSize: 8, fontWeight: '900' },
  cropModeRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  cropModeButton: { flex: 1, minHeight: 37, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 11, borderWidth: 1, borderColor: '#E4EBF4', backgroundColor: '#F8FAFD' },
  cropModeButtonActive: { backgroundColor: '#EAF3FF', borderColor: '#AACCF1' },
  cropModeText: { color: DEEP, fontSize: 8, fontWeight: '800' },
  cropControlRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 11 },
  cropControlButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#F0F5FB', borderWidth: 1, borderColor: '#E3EAF4', alignItems: 'center', justifyContent: 'center' },
  cropZoomReadout: { minWidth: 60, alignItems: 'center' },
  cropZoomLabel: { color: MUTED, fontSize: 6, fontWeight: '900', letterSpacing: 1 },
  cropZoomValue: { color: DEEP, fontSize: 12, fontWeight: '900', marginTop: 2 },
  cropResetButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: '#EAF3FF' },
  cropResetText: { color: BLUE, fontSize: 8, fontWeight: '900' },
  cropPositionPanel: { alignItems: 'center', marginTop: 12 },
  cropPositionLabel: { color: MUTED, fontSize: 8, fontWeight: '800', marginBottom: 7 },
  cropPositionControls: { flexDirection: 'row', justifyContent: 'center', gap: 7, marginBottom: 6 },
  cropArrowButton: { width: 35, height: 32, borderRadius: 10, backgroundColor: '#F1F5FA', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E3EAF4' },
  cropEditorHint: { color: MUTED, fontSize: 7, lineHeight: 11, textAlign: 'center', marginTop: 6 },

  editorFieldLabel: { color: DEEP, fontSize: 8, fontWeight: '900', letterSpacing: 0.5, marginTop: 2 },
  templateOptionRow: { flexDirection: 'row', gap: 7, marginTop: 12 },
  templateOptionButton: { flex: 1, minHeight: 38, borderRadius: 11, borderWidth: 1, borderColor: '#E4EBF4', backgroundColor: '#F8FAFD', paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  templateOptionButtonActive: { backgroundColor: '#EAF3FF', borderColor: '#AFCDF0' },
  templateOptionText: { flex: 1, color: DEEP, fontSize: 7, fontWeight: '800' },
  optionToggle: { width: 8, height: 8, borderRadius: 5, backgroundColor: '#C7D2DF' },
  optionToggleActive: { backgroundColor: '#4AAA84' },

  countHintBadge: { color: BLUE, backgroundColor: '#E8F2FF', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12, fontSize: 8, fontWeight: '900' },
  templateMiniFifthCentered: { marginLeft: '26%' },


  layoutOptionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 11 },
  layoutOptionCard: { minWidth: 128, flexGrow: 1, flexBasis: '46%', borderRadius: 13, borderWidth: 1, borderColor: '#E2EAF4', backgroundColor: '#F8FAFE', padding: 9, alignItems: 'center', justifyContent: 'center', gap: 7 },
  layoutOptionCardActive: { borderColor: BLUE, backgroundColor: '#EDF5FF' },
  layoutOptionIcon: { width: 70, height: 58, alignItems: 'stretch', justifyContent: 'center', gap: 3 },
  templateCardLayoutPreview: { alignItems: 'center', justifyContent: 'center', flex: 1, width: '100%' },
  layoutOptionSlot: { backgroundColor: '#AFCBF0', borderRadius: 3 },
  layoutOptionText: { color: '#6C83A0', fontSize: 8, fontWeight: '900', textAlign: 'center' },
  layoutPreview: { width: 72, height: 56, gap: 3, padding: 2, justifyContent: 'center' },
  layoutPreviewCompact: { width: '100%', height: 52, gap: 2, padding: 2, justifyContent: 'center' },
  layoutPreviewRow: { flexDirection: 'row', gap: 3, flex: 1, width: '100%', minHeight: 0 },
  layoutPreviewSlot: { backgroundColor: '#A8C7F0', borderColor: '#78A8E7', borderWidth: 0.7, borderRadius: 3 },
  captureSetupPreview: { height: 330, maxHeight: 440, minHeight: 260, borderRadius: 22, overflow: 'hidden', backgroundColor: '#CBD5E1', position: 'relative', marginBottom: 16, borderWidth: 2, borderColor: '#FFFFFF' },
  cropGuideOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  captureSetupCropGuide: { width: '70%', maxHeight: '88%', borderWidth: 2, borderColor: 'rgba(255,255,255,0.78)', borderStyle: 'dashed', borderRadius: 12 },
  captureSetupPreviewTop: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  captureSetupPreviewBadge: { color: '#FFFFFF', backgroundColor: 'rgba(18,34,56,0.68)', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 14, fontSize: 8, fontWeight: '900' },
  captureSetupPoseLabel: { position: 'absolute', left: 12, right: 12, bottom: 12, alignItems: 'center' },
  captureSetupPoseText: { color: '#FFFFFF', backgroundColor: 'rgba(18,34,56,0.68)', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 12, fontSize: 8, fontWeight: '800', textAlign: 'center' },
  captureSetupNativeNote: { position: 'absolute', bottom: 45, left: 12, right: 12, backgroundColor: 'rgba(18,34,56,0.78)', borderRadius: 12, padding: 9 },
  captureSetupNativeNoteText: { color: '#FFFFFF', fontSize: 8, textAlign: 'center', lineHeight: 12 },
  cameraScreen: { flex: 1, backgroundColor: '#111B2A', paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8 },
  cameraExitButton: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  cameraHeaderCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  cameraHeaderEyebrow: { color: '#AEBED1', fontSize: 7, fontWeight: '900', letterSpacing: 1.4 },
  cameraHeaderTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '900', marginTop: 3, letterSpacing: 0.5 },
  cameraPreviewStage: { flex: 1, minHeight: 260, maxHeight: 720, backgroundColor: '#7B8CA0', borderRadius: 23, overflow: 'hidden', position: 'relative', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  cameraAutoCropGuide: { width: '72%', maxHeight: '90%', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.66)', borderStyle: 'dashed', borderRadius: 11 },
  cameraOverlayTop: { position: 'absolute', top: 14, left: 14, right: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cameraCaptureFooter: { paddingTop: 11, paddingBottom: 5, gap: 8 },
  cameraCaptureMeta: { alignItems: 'center', gap: 3 },
  cameraCaptureMode: { color: '#FFFFFF', fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  cameraCaptureSub: { color: '#B7C6D8', fontSize: 8, fontWeight: '700' },
  cameraCaptureProgress: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 },
  cameraCaptureProgressTrack: { flex: 1, height: 4, maxWidth: 70, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)' },
  cameraCaptureProgressDone: { backgroundColor: '#75D8B4' },
  cameraCaptureProgressActive: { backgroundColor: '#FFFFFF', height: 6 },
  cameraShutterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 76, paddingHorizontal: 8 },
  cameraShutterSpacer: { width: 88 },
  cameraShutterSide: { width: 88, alignItems: 'flex-start', gap: 4 },
  cameraShutterSideText: { color: '#DCE7F4', fontSize: 8, fontWeight: '800' },

  videoProjectButton: { backgroundColor: '#EAF3FF', borderColor: '#BED8F5' },
  videoProjectIcon: { backgroundColor: BLUE },
  musicProjectButton: { minHeight: 62, borderRadius: 16, backgroundColor: '#F0F6FF', borderWidth: 1, borderColor: '#D9E9FB', paddingHorizontal: 11, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, marginBottom: 4 },
  musicProjectIcon: { width: 39, height: 39, borderRadius: 13, backgroundColor: '#DFEEFF', alignItems: 'center', justifyContent: 'center' },
  musicProjectTitle: { color: DEEP, fontSize: 10, fontWeight: '900' },
  musicProjectSubtitle: { color: MUTED, fontSize: 8, marginTop: 3 },
});
