import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import {
  Music2,
  FolderOpen,
  Play,
  Pause,
  Volume2,
  Trash2,
  Check,
  ChevronLeft,
  Minus,
  Plus,
  Scissors,
  Clock3,
  AudioLines,
  Sparkles,
  Heart,
  Film,
  Sun,
  Cloud,
  Clapperboard,
  Save,
  RotateCcw,
  FileAudio,
  CircleAlert,
} from 'lucide-react-native';
import type { MusicMood, MusicMixConfig, MusicTrack } from './types';

const LIBRARY_KEY = '@posepop/music-library-v1';
const MIX_KEY = '@posepop/music-mix-v1';

const MOODS: { id: MusicMood; label: string; subtitle: string; icon: React.ComponentType<any> }[] = [
  { id: 'cute', label: 'Cute', subtitle: 'Playful & sweet', icon: Sparkles },
  { id: 'romantic', label: 'Romantic', subtitle: 'Soft & warm', icon: Heart },
  { id: 'vintage', label: 'Vintage', subtitle: 'Analog & retro', icon: Film },
  { id: 'happy', label: 'Happy', subtitle: 'Bright & upbeat', icon: Sun },
  { id: 'chill', label: 'Chill', subtitle: 'Calm & mellow', icon: Cloud },
  { id: 'memories', label: 'Memories', subtitle: 'Nostalgic', icon: Clock3 },
  { id: 'cinematic', label: 'Cinematic', subtitle: 'Emotional & epic', icon: Clapperboard },
];

const BLUE = '#438BE8';
const INK = '#263D5B';
const MUTED = '#8496AC';
const PALE = '#EAF3FF';
const SUPPORTED_EXTENSIONS = new Set(['mp3', 'm4a', 'aac', 'wav', 'caf', 'aif', 'aiff']);

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const remainder = whole % 60;
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

function formatSize(bytes?: number) {
  if (!bytes || bytes <= 0) return 'Ukuran tidak diketahui';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileExtension(name: string) {
  const clean = name.split('?')[0].split('#')[0];
  return clean.includes('.') ? clean.split('.').pop()!.toLowerCase() : '';
}

function inferAudioExtension(name: string, mimeType?: string | null) {
  const fromName = fileExtension(name);
  if (fromName) return fromName;
  const mimeMap: Record<string, string> = {
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/mp4': 'm4a',
    'audio/x-m4a': 'm4a',
    'audio/aac': 'aac',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/x-caf': 'caf',
    'audio/aiff': 'aiff',
    'audio/x-aiff': 'aiff',
  };
  return mimeMap[(mimeType || '').toLowerCase()] || 'm4a';
}

function safeFileName(name: string) {
  const ext = fileExtension(name) || 'm4a';
  const base = name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'posepop-audio';
  return `${base}.${ext}`;
}

function MoodChip({ mood, active, onPress }: { mood: typeof MOODS[number]; active: boolean; onPress: () => void }) {
  const Icon = mood.icon;
  return (
    <Pressable onPress={onPress} style={[styles.moodChip, active && styles.moodChipActive]} accessibilityRole="button" accessibilityState={{ selected: active }}>
      <Icon size={15} color={active ? BLUE : '#7F91A8'} strokeWidth={2} />
      <Text style={[styles.moodChipText, active && styles.moodChipTextActive]}>{mood.label}</Text>
    </Pressable>
  );
}

function Stepper({ label, value, unit, onMinus, onPlus, disabled }: { label: string; value: string; unit?: string; onMinus: () => void; onPlus: () => void; disabled?: boolean }) {
  return (
    <View style={styles.stepperBlock}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepperRow}>
        <Pressable disabled={disabled} onPress={onMinus} style={[styles.stepperButton, disabled && styles.disabled]}><Minus size={14} color={INK}/></Pressable>
        <View style={styles.stepperValueWrap}><Text style={styles.stepperValue}>{value}</Text>{unit ? <Text style={styles.stepperUnit}>{unit}</Text> : null}</View>
        <Pressable disabled={disabled} onPress={onPlus} style={[styles.stepperButton, disabled && styles.disabled]}><Plus size={14} color={INK}/></Pressable>
      </View>
    </View>
  );
}

export type MusicStudioProps = {
  initialConfig?: MusicMixConfig | null;
  onApply: (config: MusicMixConfig | null) => void;
  onBack: () => void;
};

export default function MusicStudio({ initialConfig, onApply, onBack }: MusicStudioProps) {
  const player = useAudioPlayer(null, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<MusicTrack | null>(null);
  const [activeMood, setActiveMood] = useState<MusicMood>('cute');
  const [libraryFilter, setLibraryFilter] = useState<'all' | MusicMood>('all');
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [fadeIn, setFadeIn] = useState(0);
  const [fadeOut, setFadeOut] = useState(0);
  const [timelineWidth, setTimelineWidth] = useState(1);
  const [busy, setBusy] = useState(false);
  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const playerRef = useRef(player);
  playerRef.current = player;

  const duration = status.duration || 0;
  const effectiveEnd = trimEnd > 0 ? Math.min(trimEnd, duration || trimEnd) : duration;
  const clipDuration = Math.max(0, effectiveEnd - trimStart);
  const filteredTracks = useMemo(() => libraryFilter === 'all' ? tracks : tracks.filter((track) => track.category === libraryFilter), [tracks, libraryFilter]);
  const isPlaying = Boolean(status.playing);

  const persistTracks = useCallback(async (next: MusicTrack[]) => {
    setTracks(next);
    await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(next));
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [rawTracks, rawMix] = await Promise.all([
          AsyncStorage.getItem(LIBRARY_KEY),
          AsyncStorage.getItem(MIX_KEY),
        ]);
        if (!alive) return;
        const savedTracks: MusicTrack[] = rawTracks ? JSON.parse(rawTracks) : [];
        setTracks(savedTracks);
        const restoredMix: MusicMixConfig | null = rawMix ? JSON.parse(rawMix) : initialConfig || null;
        const preferredId = initialConfig?.trackId || restoredMix?.trackId;
        const preferredTrack = preferredId ? savedTracks.find((track) => track.id === preferredId) : undefined;
        if (preferredTrack) {
          setSelectedTrack(preferredTrack);
          setActiveMood(preferredTrack.category);
          setTrimStart(restoredMix?.trimStart || 0);
          setTrimEnd(restoredMix?.trimEnd || 0);
          setVolume(restoredMix?.volume ?? 0.85);
          setFadeIn(restoredMix?.fadeIn || 0);
          setFadeOut(restoredMix?.fadeOut || 0);
        } else if (restoredMix) {
          setTrimStart(restoredMix.trimStart || 0);
          setTrimEnd(restoredMix.trimEnd || 0);
          setVolume(restoredMix.volume ?? 0.85);
          setFadeIn(restoredMix.fadeIn || 0);
          setFadeOut(restoredMix.fadeOut || 0);
        }
      } catch (error) {
        console.warn('Tidak dapat memuat music library PosePop:', error);
        Alert.alert('Library musik tidak dapat dibuka', 'Penyimpanan musik lokal akan dimulai dari kosong.');
      } finally {
        if (alive) setLibraryLoaded(true);
      }
    })();
    return () => { alive = false; };
  }, [initialConfig?.trackId]);

  useEffect(() => {
    if (!selectedTrack?.uri) return;
    try {
      player.replace(selectedTrack.uri);
      player.volume = volume;
    } catch (error) {
      console.warn('Audio source gagal dimuat:', error);
    }
  }, [selectedTrack?.uri]);

  useEffect(() => {
    if (!selectedTrack || !status.isLoaded || !duration) return;
    if (!trimEnd || trimEnd > duration) setTrimEnd(duration);
  }, [selectedTrack?.id, status.isLoaded, duration]);

  useEffect(() => {
    if (!selectedTrack) return;
    if (isPlaying && effectiveEnd > trimStart && status.currentTime >= effectiveEnd) {
      player.pause();
      void player.seekTo(trimStart).catch((error) => console.warn('Gagal kembali ke awal trim:', error));
      return;
    }
    let fadeMultiplier = 1;
    if (fadeIn > 0 && status.currentTime < trimStart + fadeIn) {
      fadeMultiplier = Math.max(0, Math.min(1, (status.currentTime - trimStart) / fadeIn));
    }
    const fadeOutStart = Math.max(trimStart, effectiveEnd - fadeOut);
    if (fadeOut > 0 && status.currentTime >= fadeOutStart) {
      fadeMultiplier = Math.min(fadeMultiplier, Math.max(0, (effectiveEnd - status.currentTime) / fadeOut));
    }
    player.volume = Math.max(0, Math.min(1, volume * fadeMultiplier));
  }, [selectedTrack?.id, status.currentTime, isPlaying, trimStart, effectiveEnd, fadeIn, fadeOut, volume]);

  useEffect(() => () => {
    try { playerRef.current.pause(); } catch { /* player is being released */ }
  }, []);

  const pickAudio = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      const extension = inferAudioExtension(asset.name || asset.uri, asset.mimeType);
      if (!SUPPORTED_EXTENSIONS.has(extension)) {
        Alert.alert('Format audio belum didukung', 'Pilih file MP3, M4A, AAC, WAV, CAF, AIFF, atau AIF.');
        return;
      }
      if (!FileSystem.documentDirectory) throw new Error('Penyimpanan lokal aplikasi tidak tersedia.');
      const folder = `${FileSystem.documentDirectory}posepop/music/`;
      await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
      const sourceName = asset.name || `posepop-audio.${extension}`;
      const destination = `${folder}${Date.now()}-${safeFileName(sourceName.includes('.') ? sourceName : `${sourceName}.${extension}`)}`;
      await FileSystem.copyAsync({ from: asset.uri, to: destination });
      const track: MusicTrack = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: asset.name || 'Audio import',
        uri: destination,
        mimeType: asset.mimeType,
        size: asset.size,
        category: activeMood,
        addedAt: new Date().toISOString(),
      };
      const next = [track, ...tracks];
      await persistTracks(next);
      setSelectedTrack(track);
      setTrimStart(0);
      setTrimEnd(0);
      setFadeIn(0);
      setFadeOut(0);
      setLibraryFilter('all');
      Alert.alert('Audio ditambahkan', `${track.name} berhasil disalin ke library PosePop.`);
    } catch (error: any) {
      Alert.alert('Tidak dapat mengimpor audio', error?.message || 'Coba pilih file audio lain dari Files.');
    } finally {
      setBusy(false);
    }
  };

  const chooseTrack = (track: MusicTrack) => {
    player.pause();
    setSelectedTrack(track);
    setActiveMood(track.category);
    setTrimStart(0);
    setTrimEnd(0);
    setFadeIn(0);
    setFadeOut(0);
    setLibraryFilter('all');
  };

  const changeTrackMood = async (mood: MusicMood) => {
    setActiveMood(mood);
    setLibraryFilter('all');
    if (!selectedTrack) return;
    const updated = { ...selectedTrack, category: mood };
    const next = tracks.map((track) => track.id === updated.id ? updated : track);
    setSelectedTrack(updated);
    try { await persistTracks(next); }
    catch (error: any) { Alert.alert('Tag mood tidak tersimpan', error?.message || 'Periksa ruang penyimpanan aplikasi.'); }
  };

  const togglePlayback = async () => {
    if (!selectedTrack) {
      Alert.alert('Pilih audio dahulu', 'Import audio dari Files untuk mendengarkan preview.');
      return;
    }
    if (isPlaying) {
      player.pause();
      return;
    }
    if (!status.isLoaded) {
      Alert.alert('Audio sedang dimuat', 'Tunggu sampai durasi audio terbaca, lalu tekan play lagi.');
      return;
    }
    try {
      await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' });
      if (status.currentTime < trimStart || status.currentTime >= effectiveEnd) await player.seekTo(trimStart);
      player.volume = volume;
      player.play();
    } catch (error: any) {
      Alert.alert('Audio tidak dapat diputar', error?.message || 'Periksa format file audio.');
    }
  };

  const seekTimeline = async (locationX: number) => {
    if (!selectedTrack || !duration || !timelineWidth) return;
    const target = Math.max(trimStart, Math.min(effectiveEnd || duration, (locationX / timelineWidth) * duration));
    try { await player.seekTo(target); } catch (error) { console.warn('Gagal memindahkan posisi audio:', error); }
  };

  const adjustTrim = (edge: 'start' | 'end', delta: number) => {
    const end = effectiveEnd || duration;
    if (!duration) return;
    if (edge === 'start') {
      const next = Math.max(0, Math.min(end - 1, trimStart + delta));
      setTrimStart(next);
      if (status.currentTime < next || status.currentTime > end) void player.seekTo(next);
    } else {
      const next = Math.max(trimStart + 1, Math.min(duration, end + delta));
      setTrimEnd(next);
      if (status.currentTime > next) void player.seekTo(trimStart);
    }
    player.pause();
  };

  const resetTrim = () => {
    if (!duration) return;
    setTrimStart(0);
    setTrimEnd(duration);
    setFadeIn(0);
    setFadeOut(0);
    player.pause();
    void player.seekTo(0).catch((error) => console.warn('Gagal reset posisi audio:', error));
  };

  const removeTrack = (track: MusicTrack) => {
    Alert.alert('Hapus audio?', `File “${track.name}” akan dihapus dari library aplikasi.`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => {
        void (async () => {
          try {
            const next = tracks.filter((item) => item.id !== track.id);
            await persistTracks(next);
            try { await FileSystem.deleteAsync(track.uri, { idempotent: true }); } catch { /* file might already be removed */ }
            if (selectedTrack?.id === track.id) {
              player.pause();
              setSelectedTrack(null);
              setTrimStart(0);
              setTrimEnd(0);
              await AsyncStorage.deleteItem(MIX_KEY);
              onApply(null);
            }
          } catch (error: any) {
            Alert.alert('Audio tidak dapat dihapus', error?.message || 'Periksa penyimpanan aplikasi.');
          }
        })();
      }},
    ]);
  };

  const applyToProject = async () => {
    try {
      if (!selectedTrack) {
        await AsyncStorage.deleteItem(MIX_KEY);
        onApply(null);
        Alert.alert('Musik dilepas', 'Project photobooth akan berjalan tanpa soundtrack.');
        return;
      }
      const config: MusicMixConfig = {
        trackId: selectedTrack.id,
        trackName: selectedTrack.name,
        uri: selectedTrack.uri,
        category: selectedTrack.category,
        trimStart,
        trimEnd: effectiveEnd,
        volume,
        fadeIn,
        fadeOut,
        updatedAt: new Date().toISOString(),
      };
      await AsyncStorage.setItem(MIX_KEY, JSON.stringify(config));
      onApply(config);
      Alert.alert('Soundtrack disimpan', 'Pilihan musik dan pengaturan audio disimpan untuk project video PosePop.');
    } catch (error: any) {
      Alert.alert('Soundtrack tidak tersimpan', error?.message || 'Periksa penyimpanan lokal aplikasi.');
    }
  };

  const increment = (value: number, delta: number, max: number) => Math.max(0, Math.min(max, value + delta));
  const displayPosition = selectedTrack ? Math.max(trimStart, Math.min(status.currentTime, effectiveEnd || status.currentTime)) : 0;
  const trackProgress = duration > 0 ? Math.max(0, Math.min(1, displayPosition / duration)) : 0;
  const moodForTrack = (track: MusicTrack) => MOODS.find((mood) => mood.id === track.category)?.label || 'Cute';

  if (!libraryLoaded) {
    return <View style={styles.loadingScreen}><ActivityIndicator size="large" color={BLUE}/><Text style={styles.loadingText}>Menyiapkan music library…</Text></View>;
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screen}>
      <View style={styles.header}>
        <Pressable onPress={() => { player.pause(); onBack(); }} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Kembali"><ChevronLeft size={21} color={INK}/></Pressable>
        <View style={styles.headerIcon}><Music2 size={22} color={BLUE}/></View>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>POSEPOP STUDIO · SOUND LAB</Text>
          <Text style={styles.title}>Music Editor</Text>
        </View>
      </View>

      <View style={styles.heroCard}>
        <View style={styles.heroIcon}><AudioLines size={26} color="#FFFFFF"/></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroTitle}>Give your memories a soundtrack</Text>
          <Text style={styles.heroSubtitle}>Import musik sendiri, atur bagian lagu, volume, dan fade untuk video photobooth.</Text>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <View><Text style={styles.sectionTitle}>Pilih mood musik</Text><Text style={styles.sectionSubtitle}>Mood digunakan untuk mengelompokkan audio yang kamu import.</Text></View>
      </View>
      <View style={styles.moodGrid}>
        {MOODS.map((mood) => <MoodChip key={mood.id} mood={mood} active={activeMood === mood.id} onPress={() => { if (selectedTrack) void changeTrackMood(mood.id); else { setActiveMood(mood.id); if (libraryFilter !== 'all') setLibraryFilter(mood.id); } }}/>) }
      </View>

      <Pressable onPress={pickAudio} disabled={busy} style={[styles.importButton, busy && styles.disabled]}>
        {busy ? <ActivityIndicator color="#FFFFFF"/> : <FolderOpen size={19} color="#FFFFFF"/>}
        <Text style={styles.importButtonText}>{busy ? 'Mengimpor audio…' : 'Import audio dari Files'}</Text>
      </Pressable>
      <Text style={styles.supportNote}>MP3 · M4A · AAC · WAV · CAF · AIFF. Audio disalin ke penyimpanan lokal aplikasi.</Text>

      <View style={styles.sectionHeader}>
        <View><Text style={styles.sectionTitle}>My Music Library</Text><Text style={styles.sectionSubtitle}>{tracks.length} file tersimpan di perangkat</Text></View>
        <View style={styles.libraryCount}><Music2 size={13} color={BLUE}/><Text style={styles.libraryCountText}>{tracks.length}</Text></View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.libraryFilterRow}>
        <Pressable onPress={() => setLibraryFilter('all')} style={[styles.filterChip, libraryFilter === 'all' && styles.filterChipActive]}><Text style={[styles.filterText, libraryFilter === 'all' && styles.filterTextActive]}>All audio</Text></Pressable>
        {MOODS.map((mood) => <Pressable key={mood.id} onPress={() => setLibraryFilter(mood.id)} style={[styles.filterChip, libraryFilter === mood.id && styles.filterChipActive]}><Text style={[styles.filterText, libraryFilter === mood.id && styles.filterTextActive]}>{mood.label}</Text></Pressable>)}
      </ScrollView>

      {filteredTracks.length ? (
        <View style={styles.trackList}>
          {filteredTracks.map((track) => {
            const isSelected = selectedTrack?.id === track.id;
            const MoodIcon = MOODS.find((mood) => mood.id === track.category)?.icon || Music2;
            return (
              <Pressable key={track.id} onPress={() => chooseTrack(track)} style={[styles.trackRow, isSelected && styles.trackRowSelected]}>
                <View style={[styles.trackIcon, isSelected && styles.trackIconSelected]}><MoodIcon size={19} color={isSelected ? BLUE : '#7890AC'}/></View>
                <View style={styles.trackCopy}>
                  <Text style={styles.trackName} numberOfLines={1}>{track.name}</Text>
                  <Text style={styles.trackMeta}>{moodForTrack(track)} · {formatSize(track.size)}</Text>
                </View>
                {isSelected ? <View style={styles.selectedPill}><Check size={12} color="#FFFFFF"/><Text style={styles.selectedPillText}>Dipilih</Text></View> : <Pressable onPress={(event) => { event.stopPropagation(); removeTrack(track); }} hitSlop={8} style={styles.removeTrackButton}><Trash2 size={16} color="#9AA9BC"/></Pressable>}
                {isSelected ? <Pressable onPress={(event) => { event.stopPropagation(); removeTrack(track); }} hitSlop={8} style={styles.removeTrackButton}><Trash2 size={16} color="#9AA9BC"/></Pressable> : null}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={styles.emptyLibrary}>
          <View style={styles.emptyIcon}><FileAudio size={24} color={BLUE}/></View>
          <Text style={styles.emptyTitle}>{tracks.length ? 'Tidak ada audio pada mood ini' : 'Library musik masih kosong'}</Text>
          <Text style={styles.emptySubtitle}>Import file audio milikmu dari aplikasi Files. PosePop tidak mengambil lagu dari Apple Music atau Spotify.</Text>
        </View>
      )}

      {selectedTrack ? (
        <View style={styles.editorCard}>
          <View style={styles.editorTitleRow}>
            <View style={{ flex: 1 }}><Text style={styles.editorEyebrow}>NOW EDITING</Text><Text style={styles.editorTitle} numberOfLines={1}>{selectedTrack.name}</Text><Text style={styles.editorMeta}>{status.isLoaded ? `${formatTime(duration)} total duration` : status.isBuffering ? 'Memuat audio…' : 'Membaca metadata audio…'}</Text></View>
            <Pressable onPress={resetTrim} style={styles.resetButton}><RotateCcw size={14} color={BLUE}/><Text style={styles.resetButtonText}>Reset</Text></Pressable>
          </View>
          <View style={styles.trackMoodRow}><Text style={styles.trackMoodLabel}>MOOD TAG</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>{MOODS.map((mood) => <Pressable key={mood.id} onPress={() => void changeTrackMood(mood.id)} style={[styles.trackMoodChip, selectedTrack.category === mood.id && styles.trackMoodChipActive]}><Text style={[styles.trackMoodChipText, selectedTrack.category === mood.id && styles.trackMoodChipTextActive]}>{mood.label}</Text></Pressable>)}</ScrollView></View>

          {status.error ? <View style={styles.errorBanner}><CircleAlert size={16} color="#B45A5A"/><Text style={styles.errorText}>{status.error}</Text></View> : null}

          <View style={styles.playerControls}>
            <Pressable onPress={() => { void togglePlayback(); }} style={styles.mainPlayButton} disabled={!status.isLoaded}><View style={styles.mainPlayInner}>{isPlaying ? <Pause size={21} color="#FFFFFF" fill="#FFFFFF"/> : <Play size={21} color="#FFFFFF" fill="#FFFFFF"/>}</View></Pressable>
            <View style={styles.playbackReadout}>
              <Text style={styles.playbackTime}>{formatTime(status.currentTime)} <Text style={styles.playbackDuration}>/ {formatTime(duration)}</Text></Text>
              <Text style={styles.playbackHint}>{isPlaying ? 'Preview sedang diputar' : status.isLoaded ? 'Tekan play untuk preview' : 'Menunggu audio siap'}</Text>
            </View>
          </View>

          <View style={styles.timelineMeta}><Text style={styles.timelineLabel}>AUDIO TIMELINE</Text><Text style={styles.timelineLength}>{formatTime(clipDuration)} SELECTED</Text></View>
          <Pressable onLayout={(event) => setTimelineWidth(Math.max(1, event.nativeEvent.layout.width))} onPress={(event) => { void seekTimeline(event.nativeEvent.locationX); }} style={styles.timelineTrack} accessibilityRole="adjustable" accessibilityLabel="Posisi playback audio">
            <View style={styles.waveBars}>{Array.from({ length: 46 }).map((_, index) => <View key={index} style={[styles.waveBar, { height: 8 + ((index * 13 + selectedTrack.id.length * 7) % 24), opacity: index / 46 < trackProgress ? 1 : 0.46 }]} />)}</View>
            <View style={[styles.timelinePlayhead, { left: `${trackProgress * 100}%` }]}/>
            <View style={[styles.timelineRange, { left: `${duration > 0 ? (trimStart / duration) * 100 : 0}%`, width: `${duration > 0 ? Math.max(0, ((effectiveEnd - trimStart) / duration) * 100) : 0}%` }]}/>
          </Pressable>
          <View style={styles.timelineScale}><Text style={styles.timelineScaleText}>0:00</Text><Text style={styles.timelineScaleText}>{formatTime(duration / 2)}</Text><Text style={styles.timelineScaleText}>{formatTime(duration)}</Text></View>

          <View style={styles.trimHeader}><Scissors size={16} color={BLUE}/><Text style={styles.trimTitle}>Trim audio</Text><Text style={styles.trimHint}>Ubah bagian lagu yang dipakai</Text></View>
          <View style={styles.trimRow}>
            <Stepper label="START" value={formatTime(trimStart)} onMinus={() => adjustTrim('start', -0.5)} onPlus={() => adjustTrim('start', 0.5)} disabled={!duration}/>
            <View style={styles.trimDivider}/>
            <Stepper label="END" value={formatTime(effectiveEnd)} onMinus={() => adjustTrim('end', -0.5)} onPlus={() => adjustTrim('end', 0.5)} disabled={!duration}/>
          </View>
          <Text style={styles.trimFootnote}>Trim mengatur rentang preview dan menyimpan time-range untuk proses video export Phase 6.</Text>

          <View style={styles.controlBlock}>
            <View style={styles.controlHeading}><Volume2 size={16} color={BLUE}/><Text style={styles.controlTitle}>Volume</Text><Text style={styles.controlValue}>{Math.round(volume * 100)}%</Text></View>
            <View style={styles.volumeControls}>
              <Pressable onPress={() => setVolume((v) => increment(v, -0.05, 1))} style={styles.smallControl}><Minus size={15} color={INK}/></Pressable>
              <View style={styles.volumeBar}><View style={[styles.volumeFill, { width: `${volume * 100}%` }]}/></View>
              <Pressable onPress={() => setVolume((v) => increment(v, 0.05, 1))} style={styles.smallControl}><Plus size={15} color={INK}/></Pressable>
            </View>
          </View>

          <View style={styles.controlBlock}>
            <View style={styles.controlHeading}><AudioLines size={16} color={BLUE}/><Text style={styles.controlTitle}>Fade in</Text><Text style={styles.controlValue}>{fadeIn}s</Text></View>
            <View style={styles.presetRow}>{[0, 1, 2, 3].map((value) => <Pressable key={value} onPress={() => setFadeIn(value)} style={[styles.presetChip, fadeIn === value && styles.presetChipActive]}><Text style={[styles.presetText, fadeIn === value && styles.presetTextActive]}>{value === 0 ? 'Off' : `${value}s`}</Text></Pressable>)}</View>
          </View>
          <View style={styles.controlBlock}>
            <View style={styles.controlHeading}><AudioLines size={16} color={BLUE}/><Text style={styles.controlTitle}>Fade out</Text><Text style={styles.controlValue}>{fadeOut}s</Text></View>
            <View style={styles.presetRow}>{[0, 1, 2, 3].map((value) => <Pressable key={value} onPress={() => setFadeOut(value)} style={[styles.presetChip, fadeOut === value && styles.presetChipActive]}><Text style={[styles.presetText, fadeOut === value && styles.presetTextActive]}>{value === 0 ? 'Off' : `${value}s`}</Text></Pressable>)}</View>
          </View>

          <Pressable onPress={applyToProject} style={styles.applyButton}><Save size={17} color="#FFFFFF"/><Text style={styles.applyButtonText}>Simpan soundtrack untuk video</Text></Pressable>
          <Pressable onPress={() => { player.pause(); setSelectedTrack(null); setTrimStart(0); setTrimEnd(0); void AsyncStorage.deleteItem(MIX_KEY); onApply(null); }} style={styles.removeMusicLink}><Text style={styles.removeMusicText}>Lepas soundtrack dari project</Text></Pressable>
        </View>
      ) : null}

      <View style={styles.licenseNote}><CircleAlert size={15} color="#8A9BB0"/><Text style={styles.licenseText}>Gunakan audio milik sendiri atau audio yang lisensinya mengizinkan penggunaan. File offline Apple Music/Spotify yang dilindungi DRM tidak dapat diimpor sebagai file audio biasa.</Text></View>
      <View style={styles.bottomActions}><Pressable onPress={onBack} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Kembali</Text></Pressable><Pressable onPress={pickAudio} disabled={busy} style={styles.smallImportButton}><FolderOpen size={15} color={BLUE}/><Text style={styles.smallImportText}>Tambah audio</Text></Pressable></View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingScreen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F8FE' },
  loadingText: { color: MUTED, fontSize: 11, marginTop: 12, fontWeight: '700' },
  screen: { paddingHorizontal: 17, paddingTop: 14, paddingBottom: 32, backgroundColor: '#F4F8FE' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  backButton: { width: 39, height: 39, borderRadius: 13, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E4ECF6' },
  headerIcon: { width: 43, height: 43, borderRadius: 15, backgroundColor: '#E3F0FF', alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, gap: 2 },
  eyebrow: { color: '#91A3BA', fontSize: 8, fontWeight: '900', letterSpacing: 1.2 },
  title: { color: INK, fontSize: 23, fontWeight: '900', letterSpacing: -0.5 },
  heroCard: { backgroundColor: '#E3F0FF', borderRadius: 19, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  heroIcon: { width: 49, height: 49, borderRadius: 16, backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: INK, fontSize: 13, fontWeight: '900' },
  heroSubtitle: { color: '#6F86A3', fontSize: 9, lineHeight: 14, marginTop: 4 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 5, marginBottom: 10 },
  sectionTitle: { color: INK, fontSize: 13, fontWeight: '900' },
  sectionSubtitle: { color: MUTED, fontSize: 9, marginTop: 3, lineHeight: 13 },
  moodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 14 },
  moodChip: { minHeight: 36, borderRadius: 13, borderWidth: 1, borderColor: '#E4ECF6', backgroundColor: '#FFFFFF', paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 6 },
  moodChipActive: { backgroundColor: '#E6F2FF', borderColor: '#89B8F3' },
  moodChipText: { color: '#7388A2', fontSize: 9, fontWeight: '800' },
  moodChipTextActive: { color: BLUE },
  importButton: { minHeight: 47, borderRadius: 15, backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9, marginBottom: 7 },
  importButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  supportNote: { color: MUTED, fontSize: 8, lineHeight: 13, marginBottom: 17 },
  libraryCount: { minWidth: 36, height: 27, paddingHorizontal: 8, borderRadius: 10, backgroundColor: '#E7F1FF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  libraryCountText: { color: BLUE, fontSize: 9, fontWeight: '900' },
  libraryFilterRow: { gap: 7, paddingBottom: 9 },
  filterChip: { minHeight: 30, paddingHorizontal: 11, borderRadius: 11, borderWidth: 1, borderColor: '#E4ECF6', backgroundColor: '#FFFFFF', justifyContent: 'center' },
  filterChipActive: { backgroundColor: '#E7F2FF', borderColor: '#91BDF1' },
  filterText: { color: MUTED, fontSize: 8, fontWeight: '800' },
  filterTextActive: { color: BLUE },
  trackList: { gap: 7, marginBottom: 14 },
  trackRow: { minHeight: 62, backgroundColor: '#FFFFFF', borderRadius: 15, borderWidth: 1, borderColor: '#E8EEF6', padding: 9, flexDirection: 'row', alignItems: 'center', gap: 10 },
  trackRowSelected: { borderColor: '#8AB9F0', backgroundColor: '#F0F7FF' },
  trackIcon: { width: 39, height: 39, borderRadius: 13, backgroundColor: '#F0F5FB', alignItems: 'center', justifyContent: 'center' },
  trackIconSelected: { backgroundColor: '#DFEEFF' },
  trackCopy: { flex: 1, gap: 3 },
  trackName: { color: INK, fontSize: 10, fontWeight: '900' },
  trackMeta: { color: MUTED, fontSize: 8 },
  selectedPill: { backgroundColor: BLUE, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 },
  selectedPillText: { color: '#FFFFFF', fontSize: 7, fontWeight: '900' },
  removeTrackButton: { width: 28, height: 30, alignItems: 'center', justifyContent: 'center' },
  emptyLibrary: { backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#E7EEF7', padding: 20, alignItems: 'center', marginBottom: 15 },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginBottom: 9 },
  emptyTitle: { color: INK, fontSize: 12, fontWeight: '900' },
  emptySubtitle: { color: MUTED, fontSize: 9, lineHeight: 14, textAlign: 'center', marginTop: 5 },
  editorCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 14, borderWidth: 1, borderColor: '#E4ECF6', marginTop: 6, marginBottom: 14 },
  editorTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editorEyebrow: { color: '#94A6BC', fontSize: 7, fontWeight: '900', letterSpacing: 1.2 },
  editorTitle: { color: INK, fontSize: 12, fontWeight: '900', marginTop: 3 },
  editorMeta: { color: MUTED, fontSize: 8, marginTop: 3 },
  resetButton: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#EFF6FF', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 7 },
  resetButtonText: { color: BLUE, fontSize: 8, fontWeight: '900' },
  errorBanner: { flexDirection: 'row', gap: 7, backgroundColor: '#FFF2F1', borderRadius: 10, padding: 9, marginTop: 10, alignItems: 'center' },
  errorText: { color: '#A64C4C', fontSize: 8, flex: 1 },
  playerControls: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, marginBottom: 17 },
  mainPlayButton: { width: 55, height: 55, borderRadius: 19, backgroundColor: '#E4F1FF', alignItems: 'center', justifyContent: 'center' },
  mainPlayInner: { width: 42, height: 42, borderRadius: 15, backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center' },
  playbackReadout: { flex: 1, gap: 4 },
  playbackTime: { color: INK, fontSize: 19, fontWeight: '900', fontVariant: ['tabular-nums'] },
  playbackDuration: { color: MUTED, fontSize: 11, fontWeight: '600' },
  playbackHint: { color: MUTED, fontSize: 9 },
  timelineMeta: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  timelineLabel: { color: '#8093AB', fontSize: 8, fontWeight: '900', letterSpacing: 1 },
  timelineLength: { color: BLUE, fontSize: 8, fontWeight: '900' },
  timelineTrack: { height: 59, backgroundColor: '#EEF5FD', borderRadius: 12, overflow: 'hidden', justifyContent: 'center', flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 5, position: 'relative' },
  waveBars: { flex: 1, height: 45, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 2 },
  waveBar: { flex: 1, borderRadius: 4, backgroundColor: '#7CAFE8' },
  timelinePlayhead: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: '#245B9D', zIndex: 3 },
  timelineRange: { position: 'absolute', top: 2, bottom: 2, borderWidth: 1, borderColor: '#76A8E5', backgroundColor: 'rgba(94,157,232,0.10)', borderRadius: 8, zIndex: 2 },
  timelineScale: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 },
  timelineScaleText: { color: '#94A5B9', fontSize: 7, fontVariant: ['tabular-nums'] },
  trimHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 18, marginBottom: 10 },
  trimTitle: { color: INK, fontSize: 11, fontWeight: '900' },
  trimHint: { color: MUTED, fontSize: 8, flex: 1, textAlign: 'right' },
  trimRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, backgroundColor: '#F6F9FD', paddingVertical: 10 },
  stepperBlock: { flex: 1, alignItems: 'center', gap: 7 },
  stepperLabel: { color: '#90A2B8', fontSize: 7, fontWeight: '900', letterSpacing: 1 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepperButton: { width: 28, height: 28, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2EAF4', alignItems: 'center', justifyContent: 'center' },
  stepperValueWrap: { alignItems: 'center', minWidth: 44 },
  stepperValue: { color: INK, fontSize: 14, fontWeight: '900', fontVariant: ['tabular-nums'] },
  stepperUnit: { color: MUTED, fontSize: 7 },
  trimDivider: { width: 1, height: 52, backgroundColor: '#E3EBF4' },
  trimFootnote: { color: MUTED, fontSize: 8, lineHeight: 13, marginTop: 7 },
  controlBlock: { marginTop: 17 },
  controlHeading: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  controlTitle: { color: INK, fontSize: 10, fontWeight: '900', flex: 1 },
  controlValue: { color: BLUE, fontSize: 10, fontWeight: '900', fontVariant: ['tabular-nums'] },
  volumeControls: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 9 },
  smallControl: { width: 29, height: 29, borderRadius: 10, backgroundColor: '#F0F5FB', alignItems: 'center', justifyContent: 'center' },
  volumeBar: { flex: 1, height: 7, borderRadius: 8, backgroundColor: '#EAF0F7', overflow: 'hidden' },
  volumeFill: { height: 7, borderRadius: 8, backgroundColor: BLUE },
  presetRow: { flexDirection: 'row', gap: 8, marginTop: 9 },
  presetChip: { minWidth: 47, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: '#F3F7FC', borderWidth: 1, borderColor: '#E6EDF6', borderRadius: 10, alignItems: 'center' },
  presetChipActive: { backgroundColor: '#E5F1FF', borderColor: '#8AB8EF' },
  presetText: { color: '#7F91A9', fontSize: 8, fontWeight: '900' },
  presetTextActive: { color: BLUE },
  applyButton: { minHeight: 47, borderRadius: 15, backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, marginTop: 20 },
  applyButtonText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  removeMusicLink: { alignItems: 'center', paddingVertical: 11 },
  removeMusicText: { color: '#AD7880', fontSize: 8, fontWeight: '800' },
  licenseNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, backgroundColor: '#EFF4FA', borderRadius: 12, padding: 10, marginTop: 7 },
  licenseText: { color: '#7689A2', fontSize: 8, lineHeight: 13, flex: 1 },
  bottomActions: { flexDirection: 'row', gap: 9, marginTop: 16 },
  secondaryButton: { minHeight: 41, paddingHorizontal: 18, borderRadius: 13, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4ECF6', justifyContent: 'center' },
  secondaryButtonText: { color: '#70839B', fontSize: 9, fontWeight: '900' },
  smallImportButton: { flex: 1, minHeight: 41, borderRadius: 13, backgroundColor: '#E8F2FF', justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 7 },
  smallImportText: { color: BLUE, fontSize: 9, fontWeight: '900' },
  disabled: { opacity: 0.55 },

  trackMoodRow: { marginTop: 10, gap: 7 },
  trackMoodLabel: { color: '#94A6BC', fontSize: 7, fontWeight: '900', letterSpacing: 1 },
  trackMoodChip: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 9, backgroundColor: '#F2F6FB', borderWidth: 1, borderColor: '#E7EDF5' },
  trackMoodChipActive: { backgroundColor: '#E6F2FF', borderColor: '#91BDF1' },
  trackMoodChipText: { color: '#8193A9', fontSize: 7, fontWeight: '800' },
  trackMoodChipTextActive: { color: BLUE },
});
