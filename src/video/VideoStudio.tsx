import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  Download,
  Film,
  Music2,
  RectangleHorizontal,
  Share2,
  Sparkles,
  Square,
  Video,
  RectangleVertical,
} from 'lucide-react-native';
import type { MusicMixConfig } from '../music/types';
import { applyPhotoFilter } from '../../modules/posepop-ar/src';
import {
  isPosePopVideoAvailable,
  renderPosePopVideo,
  type VideoPhotoInput,
} from '../../modules/posepop-video/src';

type Props = {
  photos: VideoPhotoInput[];
  endCardUri?: string | null;
  musicMix?: MusicMixConfig | null;
  filterId?: string;
  filterIntensity?: number;
  onBack: () => void;
};

type Quality = '1080p' | '4k';
type Aspect = 'portrait' | 'square' | 'landscape';
type Motion = 'soft' | 'still';
type Transition = 'fade' | 'cut';

const BLUE = '#347FCB';
const INK = '#1E2C40';
const MUTED = '#74859B';

function formatDuration(value: number): string {
  const total = Math.max(0, Math.round(value));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return minutes > 0 ? `${minutes} m ${seconds} dtk` : `${seconds} dtk`;
}

function OptionChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.optionChip, active && styles.optionChipActive]}>
      {active ? <Check size={13} color={BLUE} strokeWidth={3} /> : null}
      <Text style={[styles.optionChipText, active && styles.optionChipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function SectionTitle({ title, note }: { title: string; note?: string }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {note ? <Text style={styles.sectionNote}>{note}</Text> : null}
    </View>
  );
}

export default function VideoStudio({ photos, endCardUri, musicMix, filterId = 'none', filterIntensity = 0.78, onBack }: Props) {
  const [quality, setQuality] = useState<Quality>('1080p');
  const [aspect, setAspect] = useState<Aspect>('portrait');
  const [motion, setMotion] = useState<Motion>('soft');
  const [transition, setTransition] = useState<Transition>('fade');
  const [photoDuration, setPhotoDuration] = useState(2.8);
  const [includeEndCard, setIncludeEndCard] = useState(Boolean(endCardUri));
  const [includeMusic, setIncludeMusic] = useState(Boolean(musicMix));
  const [busy, setBusy] = useState(false);
  const [exportedUri, setExportedUri] = useState<string | null>(null);
  const [savedToPhotos, setSavedToPhotos] = useState(false);
  const [exportDuration, setExportDuration] = useState(0);
  const [exportDimensions, setExportDimensions] = useState('');

  const dimensions = useMemo(() => {
    const longEdge = quality === '4k' ? 3840 : 1920;
    const shortEdge = quality === '4k' ? 2160 : 1080;
    if (aspect === 'landscape') return { width: longEdge, height: shortEdge };
    if (aspect === 'square') return { width: quality === '4k' ? 2160 : 1080, height: quality === '4k' ? 2160 : 1080 };
    return { width: shortEdge, height: longEdge };
  }, [quality, aspect]);

  const estimatedDuration = useMemo(() => {
    const count = photos.length + (includeEndCard && endCardUri ? 1 : 0);
    const durations = photos.length * photoDuration + (includeEndCard && endCardUri ? 2.2 : 0);
    const overlap = Math.max(0, count - 1) * (transition === 'fade' ? 0.45 : 0);
    return Math.max(0, durations - overlap);
  }, [photos.length, includeEndCard, endCardUri, photoDuration, transition]);

  const saveVideoToPhotos = async (uri: string) => {
    const permission = await MediaLibrary.requestPermissionsAsync(true);
    if (!permission.granted) {
      setSavedToPhotos(false);
      Alert.alert('Izin Photos belum diberikan', 'Video sudah selesai dirender dan tetap tersimpan di PosePop. Izinkan akses tambah media di Settings iPhone untuk menyimpannya ke Photos.');
      return false;
    }
    await MediaLibrary.saveToLibraryAsync(uri);
    setSavedToPhotos(true);
    return true;
  };

  const handleExport = async () => {
    if (!photos.length) {
      Alert.alert('Belum ada foto', 'Tambahkan minimal satu foto pada sesi kamera terlebih dahulu.');
      return;
    }
    if (!isPosePopVideoAvailable) {
      Alert.alert('Build native diperlukan', 'Renderer MP4 hanya tersedia pada aplikasi iOS hasil build Codemagic. Fitur ini tidak berjalan di Expo Go.');
      return;
    }

    setBusy(true);
    setExportedUri(null);
    setSavedToPhotos(false);
    try {
      const filteredPhotos = [] as VideoPhotoInput[];
      for (const photo of photos) {
        if (filterId === 'none') {
          filteredPhotos.push(photo);
          continue;
        }
        try {
          const filteredUri = await applyPhotoFilter(photo.uri, filterId, filterIntensity);
          filteredPhotos.push({ ...photo, uri: filteredUri || photo.uri });
        } catch (filterError) {
          console.warn('Filter per-frame tidak tersedia; memakai foto asli:', filterError);
          filteredPhotos.push(photo);
        }
      }
      const result = await renderPosePopVideo(filteredPhotos, {
        width: dimensions.width,
        height: dimensions.height,
        fps: 30,
        photoDuration,
        endCardDuration: 2.2,
        transitionDuration: transition === 'fade' ? 0.45 : 0,
        motionAmount: motion === 'soft' ? 0.08 : 0,
        endCardUri: includeEndCard ? endCardUri : null,
        music: includeMusic && musicMix ? {
          uri: musicMix.uri,
          trimStart: musicMix.trimStart,
          trimEnd: musicMix.trimEnd,
          volume: musicMix.volume,
          fadeIn: musicMix.fadeIn,
          fadeOut: musicMix.fadeOut,
        } : null,
      });
      setExportedUri(result.uri);
      setExportDuration(result.duration);
      setExportDimensions(`${result.width} × ${result.height}`);
      try {
        await saveVideoToPhotos(result.uri);
      } catch (saveError: any) {
        Alert.alert('Video selesai, belum masuk Photos', saveError?.message || 'File MP4 tetap tersimpan di folder dokumen PosePop dan bisa dibagikan.');
      }
    } catch (error: any) {
      const message = error?.message || 'Periksa kembali foto, file audio, dan ruang penyimpanan iPhone.';
      Alert.alert('Ekspor MP4 gagal', quality === '4k' ? `${message}\n\nCoba pilih 1080p jika perangkat kehabisan memori atau encoder 4K tidak didukung.` : message);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAgain = async () => {
    if (!exportedUri) return;
    try {
      await saveVideoToPhotos(exportedUri);
      Alert.alert('Video tersimpan', 'File MP4 sudah masuk ke Photos iPhone.');
    } catch (error: any) {
      Alert.alert('Tidak dapat menyimpan video', error?.message || 'Periksa izin Photos di Settings iPhone.');
    }
  };

  const handleShare = async () => {
    if (!exportedUri) return;
    try {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(exportedUri, { mimeType: 'video/mp4', dialogTitle: 'Bagikan video PosePop' });
      } else {
        Alert.alert('Berbagi tidak tersedia', 'Coba simpan video ke Photos terlebih dahulu.');
      }
    } catch (error: any) {
      Alert.alert('Tidak dapat membagikan video', error?.message || 'Coba lagi.');
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Kembali ke editor foto" onPress={onBack} style={styles.backButton}>
          <ChevronLeft size={21} color={INK} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>POSEPOP VIDEO STUDIO</Text>
          <Text style={styles.title}>Buat video kenangan</Text>
          <Text style={styles.subtitle}>Susun foto, gerakan halus, transisi, dan soundtrack menjadi MP4.</Text>
        </View>
      </View>

      <View style={styles.previewCard}>
        {endCardUri ? <Image source={{ uri: endCardUri }} style={styles.poster} resizeMode="contain" /> : <View style={[styles.poster, styles.posterFallback]}><Film size={34} color={BLUE} /><Text style={styles.posterFallbackText}>Preview video PosePop</Text></View>}
        <View style={styles.previewFooter}>
          <View style={styles.previewMeta}><Video size={14} color={BLUE} /><Text style={styles.previewMetaText}>{photos.length} foto · 30 FPS</Text></View>
          <Text style={styles.previewMetaText}>± {formatDuration(estimatedDuration)}</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbnailRow}>
          {photos.map((photo, index) => (
            <View key={photo.id} style={styles.thumbnailWrap}>
              <Image source={{ uri: photo.uri }} style={styles.thumbnail} />
              <Text style={styles.thumbnailLabel}>{String(index + 1).padStart(2, '0')}</Text>
            </View>
          ))}
          {includeEndCard && endCardUri ? <View style={styles.endCardTag}><Sparkles size={13} color={BLUE} /><Text style={styles.endCardTagText}>Design akhir</Text></View> : null}
        </ScrollView>
      </View>

      <View style={styles.panel}>
        <SectionTitle title="Kualitas video" note="MP4 · H.264" />
        <View style={styles.optionRow}>
          <OptionChip label="1080p Full HD" active={quality === '1080p'} onPress={() => setQuality('1080p')} />
          <OptionChip label="4K · jika didukung" active={quality === '4k'} onPress={() => setQuality('4k')} />
        </View>
        <Text style={styles.helperText}>4K membutuhkan memori dan kemampuan encoder yang lebih tinggi. Bila gagal, pilih 1080p.</Text>
      </View>

      <View style={styles.panel}>
        <SectionTitle title="Rasio layar" />
        <View style={styles.ratioRow}>
          <Pressable onPress={() => setAspect('portrait')} style={[styles.ratioButton, aspect === 'portrait' && styles.ratioButtonActive]}>
            <RectangleVertical size={20} color={aspect === 'portrait' ? BLUE : MUTED} />
            <Text style={[styles.ratioLabel, aspect === 'portrait' && styles.ratioLabelActive]}>9:16</Text>
            <Text style={styles.ratioSub}>Story / Reels</Text>
          </Pressable>
          <Pressable onPress={() => setAspect('square')} style={[styles.ratioButton, aspect === 'square' && styles.ratioButtonActive]}>
            <Square size={20} color={aspect === 'square' ? BLUE : MUTED} />
            <Text style={[styles.ratioLabel, aspect === 'square' && styles.ratioLabelActive]}>1:1</Text>
            <Text style={styles.ratioSub}>Square</Text>
          </Pressable>
          <Pressable onPress={() => setAspect('landscape')} style={[styles.ratioButton, aspect === 'landscape' && styles.ratioButtonActive]}>
            <RectangleHorizontal size={20} color={aspect === 'landscape' ? BLUE : MUTED} />
            <Text style={[styles.ratioLabel, aspect === 'landscape' && styles.ratioLabelActive]}>16:9</Text>
            <Text style={styles.ratioSub}>YouTube</Text>
          </Pressable>
        </View>
        <Text style={styles.dimensionsText}>Ukuran render: {dimensions.width} × {dimensions.height}</Text>
      </View>

      <View style={styles.panel}>
        <SectionTitle title="Durasi setiap foto" note="Per foto" />
        <View style={styles.optionRow}>
          {[2.2, 2.8, 3.4].map((value) => <OptionChip key={value} label={`${value.toFixed(1)} dtk`} active={photoDuration === value} onPress={() => setPhotoDuration(value)} />)}
        </View>
        <View style={styles.controlDivider} />
        <SectionTitle title="Gerakan foto" />
        <View style={styles.optionRow}>
          <OptionChip label="Zoom pelan" active={motion === 'soft'} onPress={() => setMotion('soft')} />
          <OptionChip label="Tanpa gerakan" active={motion === 'still'} onPress={() => setMotion('still')} />
        </View>
        <View style={styles.controlDivider} />
        <SectionTitle title="Transisi antar foto" />
        <View style={styles.optionRow}>
          <OptionChip label="Crossfade" active={transition === 'fade'} onPress={() => setTransition('fade')} />
          <OptionChip label="Potong langsung" active={transition === 'cut'} onPress={() => setTransition('cut')} />
        </View>
      </View>

      <View style={styles.panel}>
        <SectionTitle title="Elemen video" />
        <Pressable onPress={() => setIncludeEndCard((value) => !value)} style={styles.toggleRow}>
          <View style={styles.toggleIcon}><Sparkles size={17} color={BLUE} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleTitle}>Tampilkan desain photo strip di akhir</Text>
            <Text style={styles.toggleDescription}>Menggunakan hasil Template Editor sebagai kartu penutup.</Text>
          </View>
          <View style={[styles.checkbox, includeEndCard && styles.checkboxActive]}>{includeEndCard ? <Check size={13} color="#FFFFFF" /> : null}</View>
        </Pressable>
        <View style={styles.controlDivider} />
        <Pressable disabled={!musicMix} onPress={() => setIncludeMusic((value) => !value)} style={[styles.toggleRow, !musicMix && { opacity: 0.55 }]}>
          <View style={styles.toggleIcon}><Music2 size={17} color={BLUE} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleTitle}>Gunakan soundtrack</Text>
            <Text style={styles.toggleDescription}>{musicMix ? `${musicMix.trackName} · trim, volume, fade dari Phase 5` : 'Belum ada musik yang dipilih di Music Studio.'}</Text>
          </View>
          <View style={[styles.checkbox, includeMusic && Boolean(musicMix) && styles.checkboxActive]}>{includeMusic && musicMix ? <Check size={13} color="#FFFFFF" /> : null}</View>
        </Pressable>
      </View>

      {!isPosePopVideoAvailable ? (
        <View style={styles.nativeNotice}>
          <Text style={styles.nativeNoticeTitle}>Perlu build iOS native</Text>
          <Text style={styles.nativeNoticeText}>Renderer MP4 memakai AVFoundation dan tidak tersedia di Expo Go. Build ulang melalui Codemagic setelah memasang Phase 6.</Text>
        </View>
      ) : null}

      <Pressable disabled={busy || !photos.length || !isPosePopVideoAvailable} onPress={handleExport} style={[styles.exportButton, (busy || !photos.length || !isPosePopVideoAvailable) && styles.disabledButton]}>
        {busy ? <ActivityIndicator color="#FFFFFF" /> : <Film size={18} color="#FFFFFF" />}
        <Text style={styles.exportButtonText}>{busy ? 'Merender video MP4…' : exportedUri ? 'Render ulang video' : 'Render & simpan MP4'}</Text>
      </Pressable>
      <Text style={styles.bottomHint}>Ekspor berjalan di iPhone. Jaga aplikasi tetap terbuka sampai proses selesai.</Text>

      {exportedUri ? (
        <View style={styles.completedCard}>
          <View style={styles.completedIcon}><CheckCircle2 size={22} color="#288D69" /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.completedTitle}>Video berhasil dirender</Text>
            <Text style={styles.completedInfo}>{exportDimensions} · {formatDuration(exportDuration)} · MP4</Text>
            <Text style={styles.savedStatus}>{savedToPhotos ? 'Tersimpan di Photos iPhone' : 'Tersimpan di folder PosePop · belum masuk Photos'}</Text>
          </View>
          {!savedToPhotos ? <Pressable onPress={handleSaveAgain} style={styles.smallAction}><Download size={15} color={BLUE} /><Text style={styles.smallActionText}>Simpan</Text></Pressable> : null}
          <Pressable onPress={handleShare} style={styles.shareAction}><Share2 size={18} color={BLUE} /></Pressable>
        </View>
      ) : null}
      <View style={{ height: 28 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F7FC' },
  content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 20 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, marginBottom: 16 },
  backButton: { width: 38, height: 38, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5EDF7', alignItems: 'center', justifyContent: 'center' },
  eyebrow: { color: BLUE, fontSize: 9, fontWeight: '900', letterSpacing: 1.1, marginTop: 2 },
  title: { color: INK, fontSize: 22, lineHeight: 27, fontWeight: '900', marginTop: 3 },
  subtitle: { color: MUTED, fontSize: 11, lineHeight: 16, marginTop: 3 },
  previewCard: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E5EDF7', padding: 11, marginBottom: 13 },
  poster: { width: '100%', height: 190, borderRadius: 13, backgroundColor: '#EDF3FB' },
  posterFallback: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  posterFallbackText: { color: MUTED, fontSize: 11, fontWeight: '700' },
  previewFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 9 },
  previewMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  previewMetaText: { color: MUTED, fontSize: 10, fontWeight: '800' },
  thumbnailRow: { gap: 7, paddingTop: 10, alignItems: 'center' },
  thumbnailWrap: { width: 43, height: 49, borderRadius: 9, overflow: 'hidden', backgroundColor: '#EDF3FB' },
  thumbnail: { width: '100%', height: '100%' },
  thumbnailLabel: { position: 'absolute', right: 3, bottom: 3, color: '#FFFFFF', fontSize: 8, fontWeight: '900', textShadowColor: '#000000', textShadowRadius: 3 },
  endCardTag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#EDF5FF', borderRadius: 9, paddingHorizontal: 8, paddingVertical: 6 },
  endCardTagText: { color: BLUE, fontSize: 9, fontWeight: '800' },
  panel: { backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#E5EDF7', padding: 13, marginBottom: 11 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 9 },
  sectionTitle: { color: INK, fontSize: 12, fontWeight: '900' },
  sectionNote: { color: MUTED, fontSize: 9, fontWeight: '700' },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  optionChip: { minHeight: 33, paddingHorizontal: 10, borderRadius: 10, backgroundColor: '#F5F8FC', borderWidth: 1, borderColor: '#E8EFF8', flexDirection: 'row', alignItems: 'center', gap: 5 },
  optionChipActive: { backgroundColor: '#EDF5FF', borderColor: '#B8D7F7' },
  optionChipText: { color: '#62758D', fontSize: 10, fontWeight: '800' },
  optionChipTextActive: { color: BLUE },
  helperText: { color: MUTED, fontSize: 9, lineHeight: 14, marginTop: 8 },
  ratioRow: { flexDirection: 'row', gap: 8 },
  ratioButton: { flex: 1, minHeight: 77, borderRadius: 12, backgroundColor: '#F7F9FC', borderWidth: 1, borderColor: '#E8EFF8', justifyContent: 'center', alignItems: 'center', gap: 4 },
  ratioButtonActive: { backgroundColor: '#EDF5FF', borderColor: '#B8D7F7' },
  ratioLabel: { color: '#657890', fontSize: 11, fontWeight: '900' },
  ratioLabelActive: { color: BLUE },
  ratioSub: { color: MUTED, fontSize: 8, fontWeight: '700' },
  dimensionsText: { color: MUTED, fontSize: 9, fontWeight: '700', marginTop: 9 },
  controlDivider: { height: 1, backgroundColor: '#EDF1F7', marginVertical: 12 },
  toggleRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 9 },
  toggleIcon: { width: 33, height: 33, borderRadius: 11, backgroundColor: '#EDF5FF', alignItems: 'center', justifyContent: 'center' },
  toggleTitle: { color: INK, fontSize: 10, fontWeight: '900' },
  toggleDescription: { color: MUTED, fontSize: 9, lineHeight: 13, marginTop: 3 },
  checkbox: { width: 21, height: 21, borderRadius: 7, borderWidth: 1.4, borderColor: '#B7C5D7', alignItems: 'center', justifyContent: 'center' },
  checkboxActive: { backgroundColor: BLUE, borderColor: BLUE },
  nativeNotice: { borderRadius: 13, backgroundColor: '#FFF8E9', borderWidth: 1, borderColor: '#F3DDA9', padding: 12, marginBottom: 11 },
  nativeNoticeTitle: { color: '#805B16', fontSize: 11, fontWeight: '900' },
  nativeNoticeText: { color: '#866D3F', fontSize: 9, lineHeight: 14, marginTop: 4 },
  exportButton: { minHeight: 50, borderRadius: 15, backgroundColor: BLUE, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 2 },
  disabledButton: { opacity: 0.48 },
  exportButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  bottomHint: { color: MUTED, fontSize: 9, textAlign: 'center', lineHeight: 13, marginTop: 8 },
  completedCard: { backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#DDEDE6', padding: 11, flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 14 },
  completedIcon: { width: 35, height: 35, borderRadius: 12, backgroundColor: '#EAF7F0', alignItems: 'center', justifyContent: 'center' },
  completedTitle: { color: INK, fontSize: 11, fontWeight: '900' },
  completedInfo: { color: MUTED, fontSize: 9, marginTop: 3 },
  savedStatus: { color: '#318466', fontSize: 8, fontWeight: '800', marginTop: 4 },
  smallAction: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#EDF5FF', paddingHorizontal: 8, paddingVertical: 7, borderRadius: 9 },
  smallActionText: { color: BLUE, fontSize: 9, fontWeight: '900' },
  shareAction: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#EDF5FF', alignItems: 'center', justifyContent: 'center' },
});
