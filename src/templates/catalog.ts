import type { ComponentType } from 'react';
import {
  Heart, Flower2, Cloud, Film, Newspaper, Plane, Ticket, Sparkles,
  Star, Camera, Flower, BookOpen,
} from 'lucide-react-native';

export type TemplateId =
  | 'pink-gingham'
  | 'lavender-teddy'
  | 'cloud-garden'
  | 'boarding-pass'
  | 'airline-journal'
  | 'breaking-news'
  | 'theater-ticket'
  | 'retro-film'
  | 'scrapbook-memories'
  | 'denim-photocard'
  | 'romantic-letter'
  | 'summer-postcard';

export type TemplateCategory =
  | 'all'
  | 'kawaii'
  | 'travel'
  | 'editorial'
  | 'retro'
  | 'scrapbook'
  | 'special';

export type TemplatePattern =
  | 'gingham-pink'
  | 'gingham-lavender'
  | 'clouds'
  | 'ticket-perforation'
  | 'airline-grid'
  | 'newspaper'
  | 'ticket-lines'
  | 'film-holes'
  | 'paper-collage'
  | 'denim-stitch'
  | 'letter-paper'
  | 'summer-stamp';

export type TemplateDecoration =
  | 'kawaii'
  | 'teddy'
  | 'garden'
  | 'travel'
  | 'airline'
  | 'editorial'
  | 'ticket'
  | 'film'
  | 'scrapbook'
  | 'denim'
  | 'romantic'
  | 'summer';

export type PhotoSlotLayout = {
  singleColumns: 1;
  stackColumns: 1;
  gridColumns: 2;
  singleHeight: number;
  stackHeight: number;
  gridHeight: number;
  gap: number;
  aspectRatio: number;
};

export type TemplateLayer =
  | { id: string; type: 'background'; color: string }
  | { id: string; type: 'texture'; pattern: TemplatePattern; opacity: number }
  | { id: string; type: 'photo-slots'; layout: PhotoSlotLayout }
  | { id: string; type: 'frame'; style: 'rounded' | 'ticket' | 'film' | 'editorial' | 'polaroid' | 'lace' }
  | { id: string; type: 'decoration'; decoration: TemplateDecoration; position: 'corners' | 'header' | 'footer' | 'foreground' }
  | { id: string; type: 'typography'; header: string; footer: string; titleStyle: 'display' | 'editorial' | 'ticket' | 'handwritten' };

export type TemplateDefinition = {
  id: TemplateId;
  name: string;
  subtitle: string;
  category: Exclude<TemplateCategory, 'all'>;
  icon: ComponentType<any>;
  background: string;
  paper: string;
  border: string;
  accent: string;
  accentSoft: string;
  text: string;
  mutedText: string;
  pattern: TemplatePattern;
  decoration: TemplateDecoration;
  frameStyle: 'rounded' | 'ticket' | 'film' | 'editorial' | 'polaroid' | 'lace';
  header: string;
  footer: string;
  topLabel: string;
  bottomLabel: string;
  slotLayout: PhotoSlotLayout;
  layers: TemplateLayer[];
  isNew?: boolean;
};

const standardLayout: PhotoSlotLayout = {
  singleColumns: 1,
  stackColumns: 1,
  gridColumns: 2,
  singleHeight: 280,
  stackHeight: 152,
  gridHeight: 128,
  gap: 10,
  aspectRatio: 1.28,
};

function makeTemplate(
  data: Omit<TemplateDefinition, 'layers' | 'slotLayout'> & {
    frameStyle: TemplateDefinition['frameStyle'];
    slotLayout?: PhotoSlotLayout;
  },
): TemplateDefinition {
  const slotLayout = data.slotLayout || standardLayout;
  return {
    ...data,
    slotLayout,
    layers: [
      { id: 'background', type: 'background', color: data.background },
      { id: 'texture', type: 'texture', pattern: data.pattern, opacity: 0.34 },
      { id: 'photo-slots', type: 'photo-slots', layout: slotLayout },
      { id: 'photo-frame', type: 'frame', style: data.frameStyle },
      { id: 'decor-header', type: 'decoration', decoration: data.decoration, position: 'header' },
      { id: 'decor-corners', type: 'decoration', decoration: data.decoration, position: 'corners' },
      { id: 'typography', type: 'typography', header: data.header, footer: data.footer, titleStyle: data.category === 'editorial' ? 'editorial' : data.category === 'travel' ? 'ticket' : data.category === 'scrapbook' ? 'handwritten' : 'display' },
      { id: 'decor-footer', type: 'decoration', decoration: data.decoration, position: 'footer' },
      { id: 'decor-foreground', type: 'decoration', decoration: data.decoration, position: 'foreground' },
    ],
  };
}

export const TEMPLATE_CATEGORIES: { id: TemplateCategory; label: string; icon: ComponentType<any> }[] = [
  { id: 'all', label: 'Semua', icon: Sparkles },
  { id: 'kawaii', label: 'Kawaii', icon: Heart },
  { id: 'travel', label: 'Travel', icon: Plane },
  { id: 'editorial', label: 'Editorial', icon: Newspaper },
  { id: 'retro', label: 'Retro Film', icon: Film },
  { id: 'scrapbook', label: 'Scrapbook', icon: BookOpen },
  { id: 'special', label: 'Special', icon: Star },
];

export const TEMPLATES: TemplateDefinition[] = [
  makeTemplate({
    id: 'pink-gingham', name: 'Pink Gingham', subtitle: 'Pita, cherry & soft check', category: 'kawaii', icon: Heart,
    background: '#F8DDE8', paper: '#FFF8FB', border: '#E7A8C2', accent: '#C95E89', accentSoft: '#F5C8D9', text: '#7F3F60', mutedText: '#AA718B',
    pattern: 'gingham-pink', decoration: 'kawaii', frameStyle: 'lace', header: 'SWEET LITTLE MEMORIES', footer: 'A LITTLE PHOTO DAY TO KEEP', topLabel: 'RIBBON & CHERRY CLUB', bottomLabel: 'MADE WITH LOVE',
  }),
  makeTemplate({
    id: 'lavender-teddy', name: 'Lavender Teddy', subtitle: 'Lilac, lace & teddy club', category: 'kawaii', icon: Star,
    background: '#E7DDF3', paper: '#FCF8FF', border: '#BBA4D5', accent: '#82649E', accentSoft: '#D8C5EB', text: '#5B456E', mutedText: '#907DA6',
    pattern: 'gingham-lavender', decoration: 'teddy', frameStyle: 'rounded', header: 'TEDDY BEAR PHOTO CLUB', footer: 'HUGS, SMILES & LITTLE THINGS', topLabel: 'LAVENDER DAYDREAM', bottomLabel: 'OUR LITTLE ARCHIVE',
  }),
  makeTemplate({
    id: 'cloud-garden', name: 'Cloud Garden', subtitle: 'Baby blue & flower notes', category: 'kawaii', icon: Cloud,
    background: '#DCEFF8', paper: '#F8FCFF', border: '#A6D3DF', accent: '#5D9DA8', accentSoft: '#C8E7EA', text: '#376E79', mutedText: '#7CAAB3',
    pattern: 'clouds', decoration: 'garden', frameStyle: 'lace', header: 'CLOUD NINE PHOTO DAY', footer: 'BLOOM WHERE YOU ARE', topLabel: 'FLOWER GARDEN STUDIO', bottomLabel: 'KEEP THIS MOMENT',
  }),
  makeTemplate({
    id: 'boarding-pass', name: 'Vintage Boarding Pass', subtitle: 'Travel ticket & barcode', category: 'travel', icon: Plane,
    background: '#E9E2D6', paper: '#FFFDF6', border: '#C5B59C', accent: '#B54B46', accentSoft: '#F1D7CC', text: '#403A34', mutedText: '#81776C',
    pattern: 'ticket-perforation', decoration: 'travel', frameStyle: 'ticket', header: 'MEMORY AIRLINES', footer: 'YOUR MOMENT IS READY FOR TAKEOFF', topLabel: 'BOARDING PASS · PHOTO EDITION', bottomLabel: 'GATE 04 / SEAT 02A',
  }),
  makeTemplate({
    id: 'airline-journal', name: 'Airline Journal', subtitle: 'Passport details & snapshots', category: 'travel', icon: Ticket,
    background: '#87343D', paper: '#FFF9EF', border: '#D8C09A', accent: '#8E3C43', accentSoft: '#EEDFC7', text: '#5D2931', mutedText: '#9B6B6D',
    pattern: 'airline-grid', decoration: 'airline', frameStyle: 'ticket', header: 'DEPARTURE: GOOD TIMES', footer: 'ARRIVAL: FOREVER MEMORIES', topLabel: 'THE MEMORY JOURNAL', bottomLabel: 'NON-STOP SMILES',
  }),
  makeTemplate({
    id: 'breaking-news', name: 'Breaking News', subtitle: 'Editorial newspaper layout', category: 'editorial', icon: Newspaper,
    background: '#D9D7D1', paper: '#F8F6EF', border: '#353535', accent: '#242424', accentSoft: '#E6E2D8', text: '#171717', mutedText: '#69665F',
    pattern: 'newspaper', decoration: 'editorial', frameStyle: 'editorial', header: 'BREAKING NEWS', footer: 'SPECIAL PHOTO BOOTH EDITION', topLabel: 'THE DAILY MEMORY TIMES', bottomLabel: 'EXTRA · EXTRA · KEEP FOREVER',
  }),
  makeTemplate({
    id: 'theater-ticket', name: 'Theater Ticket', subtitle: 'Showtime & admission stub', category: 'editorial', icon: Ticket,
    background: '#DCE7F2', paper: '#F9FCFF', border: '#9FB5CC', accent: '#345C82', accentSoft: '#C7D8E8', text: '#1F3F5F', mutedText: '#69829B',
    pattern: 'ticket-lines', decoration: 'ticket', frameStyle: 'ticket', header: 'THEATER PHOTO PASS', footer: 'ADMIT ONE · KEEP FOREVER', topLabel: 'TONIGHT ONLY / MEMORY SHOW', bottomLabel: 'ROW A · SEAT 01',
  }),
  makeTemplate({
    id: 'retro-film', name: 'Retro Film', subtitle: '35mm analog contact sheet', category: 'retro', icon: Film,
    background: '#1E2530', paper: '#EEEAE0', border: '#D8C99F', accent: '#D7B875', accentSoft: '#4B5260', text: '#222934', mutedText: '#D7C99F',
    pattern: 'film-holes', decoration: 'film', frameStyle: 'film', header: 'ROLL 08 · GOOD TIMES', footer: 'SHOT ON MEMORY · 35MM', topLabel: 'ANALOG PHOTO LAB', bottomLabel: 'FRAME BY FRAME',
  }),
  makeTemplate({
    id: 'scrapbook-memories', name: 'Scrapbook Memories', subtitle: 'Washi tape & layered paper', category: 'scrapbook', icon: BookOpen,
    background: '#D7E3F0', paper: '#FFFDF7', border: '#B9C8D9', accent: '#547A9C', accentSoft: '#F0D9C1', text: '#314E68', mutedText: '#748BA3',
    pattern: 'paper-collage', decoration: 'scrapbook', frameStyle: 'polaroid', header: 'LITTLE MOMENTS, BIG MEMORIES', footer: 'COLLECTED IN OUR MEMORY BOOK', topLabel: 'MEMORY SCRAPBOOK / VOL. 01', bottomLabel: 'STICK IT · KEEP IT',
  }),
  makeTemplate({
    id: 'denim-photocard', name: 'Denim Photocard', subtitle: 'Blue denim & stitched borders', category: 'scrapbook', icon: Camera,
    background: '#7696B8', paper: '#E5EEF7', border: '#315578', accent: '#244667', accentSoft: '#B7CCDF', text: '#183A5A', mutedText: '#4D6E8F',
    pattern: 'denim-stitch', decoration: 'denim', frameStyle: 'polaroid', header: 'PHOTO STRIP THEATER VER.', footer: 'BLUE HOUR · GOOD COMPANY', topLabel: 'DENIM PHOTO ARCHIVE', bottomLabel: 'KEEP IT CLOSE',
  }),
  makeTemplate({
    id: 'romantic-letter', name: 'Romantic Letter', subtitle: 'Love notes & rose paper', category: 'special', icon: Heart,
    background: '#F1D7DE', paper: '#FFF9F7', border: '#D99EAE', accent: '#A94F69', accentSoft: '#EBC3CF', text: '#713A4C', mutedText: '#AA7483',
    pattern: 'letter-paper', decoration: 'romantic', frameStyle: 'lace', header: 'DEAR YOU, WITH LOVE', footer: 'A DAY I WANT TO REMEMBER', topLabel: 'POSTMARKED WITH A SMILE', bottomLabel: 'LOVE, ALWAYS',
  }),
  makeTemplate({
    id: 'summer-postcard', name: 'Summer Postcard', subtitle: 'Sunny trip & stamp details', category: 'special', icon: Flower,
    background: '#F2D9A6', paper: '#FFF8E6', border: '#D5A85F', accent: '#B66A3B', accentSoft: '#F4E3BD', text: '#774829', mutedText: '#9D7950',
    pattern: 'summer-stamp', decoration: 'summer', frameStyle: 'rounded', header: 'POSTCARD FROM SUMMER', footer: 'WISH YOU WERE HERE', topLabel: 'SUNSHINE MEMORY CLUB', bottomLabel: 'SENT WITH A LITTLE SUN',
  }),
];

export const getTemplate = (id: TemplateId): TemplateDefinition =>
  TEMPLATES.find((template) => template.id === id) || TEMPLATES[0];

export type PhotoLayoutPreset =
  | 'pair-portrait' | 'pair-stack'
  | 'trio-row' | 'trio-feature'
  | 'four-grid' | 'four-stack'
  | 'five-wide-bottom' | 'five-stack'
  | 'six-three-by-two' | 'six-two-by-three'
  | 'seven-wide-bottom' | 'seven-stack'
  | 'eight-four-by-two' | 'eight-two-by-four'
  | 'single';

export type PhotoGridSlot = { width: number; aspectRatio: number };
export type PhotoGridRow = { slots: PhotoGridSlot[] };

const fourThreeRatio = 4 / 3; // User-requested 4:3 tiles, not square or extra-wide crops.
const landscapeRatio = 1.55;
const mediumLandscapeRatio = 1.18;

const layoutOptions: Record<number, { id: PhotoLayoutPreset; label: string }[]> = {
  1: [{ id: 'single', label: 'Satu foto' }],
  2: [
    { id: 'pair-portrait', label: 'Berdampingan · 4:3' },
    { id: 'pair-stack', label: 'Atas & bawah' },
  ],
  3: [
    { id: 'trio-row', label: 'Tiga sejajar · 4:3' },
    { id: 'trio-feature', label: 'Dua + satu lebar' },
  ],
  4: [
    { id: 'four-grid', label: '2 × 2' },
    { id: 'four-stack', label: 'Empat vertikal' },
  ],
  5: [
    { id: 'five-wide-bottom', label: '4 kotak + 1 landscape' },
    { id: 'five-stack', label: 'Lima vertikal' },
  ],
  6: [
    { id: 'six-three-by-two', label: '3 + 3' },
    { id: 'six-two-by-three', label: '2 × 3' },
  ],
  7: [
    { id: 'seven-wide-bottom', label: '3 + 3 + landscape' },
    { id: 'seven-stack', label: 'Tujuh vertikal' },
  ],
  8: [
    { id: 'eight-four-by-two', label: '4 + 4' },
    { id: 'eight-two-by-four', label: '2 × 4' },
  ],
};

export function getPhotoLayoutOptions(count: number) {
  return layoutOptions[Math.max(1, Math.min(8, count))] || layoutOptions[4];
}

export function getDefaultPhotoLayout(count: number): PhotoLayoutPreset {
  return getPhotoLayoutOptions(count)[0].id;
}

const row = (count: number, width: number, aspectRatio: number): PhotoGridRow => ({
  slots: Array.from({ length: count }, () => ({ width, aspectRatio })),
});

export function getPhotoGrid(count: number, _layout: PhotoSlotLayout = standardLayout, preset?: PhotoLayoutPreset) {
  const safeCount = Math.max(1, Math.min(8, count));
  const selected = preset || getDefaultPhotoLayout(safeCount);
  let rows: PhotoGridRow[];

  switch (selected) {
    case 'pair-stack': rows = [row(1, 1, mediumLandscapeRatio), row(1, 1, mediumLandscapeRatio)]; break;
    case 'trio-row': rows = [row(3, 0.315, fourThreeRatio)]; break;
    case 'trio-feature': rows = [row(1, 1, landscapeRatio), row(2, 0.48, fourThreeRatio)]; break;
    case 'four-stack': rows = [row(1, 1, mediumLandscapeRatio), row(1, 1, mediumLandscapeRatio), row(1, 1, mediumLandscapeRatio), row(1, 1, mediumLandscapeRatio)]; break;
    case 'five-stack': rows = Array.from({ length: 5 }, () => row(1, 1, mediumLandscapeRatio)); break;
    case 'five-wide-bottom': rows = [row(2, 0.48, fourThreeRatio), row(2, 0.48, fourThreeRatio), row(1, 1, landscapeRatio)]; break;
    case 'six-three-by-two': rows = [row(3, 0.315, fourThreeRatio), row(3, 0.315, fourThreeRatio)]; break;
    case 'six-two-by-three': rows = [row(2, 0.48, fourThreeRatio), row(2, 0.48, fourThreeRatio), row(2, 0.48, fourThreeRatio)]; break;
    case 'seven-stack': rows = Array.from({ length: 7 }, () => row(1, 1, mediumLandscapeRatio)); break;
    case 'seven-wide-bottom': rows = [row(3, 0.315, fourThreeRatio), row(3, 0.315, fourThreeRatio), row(1, 1, landscapeRatio)]; break;
    case 'eight-four-by-two': rows = [row(4, 0.235, fourThreeRatio), row(4, 0.235, fourThreeRatio)]; break;
    case 'eight-two-by-four': rows = [row(2, 0.48, fourThreeRatio), row(2, 0.48, fourThreeRatio), row(2, 0.48, fourThreeRatio), row(2, 0.48, fourThreeRatio)]; break;
    case 'pair-portrait': rows = [row(2, 0.48, fourThreeRatio)]; break;
    case 'single': rows = [row(1, 1, fourThreeRatio)]; break;
    case 'four-grid': rows = [row(2, 0.48, fourThreeRatio), row(2, 0.48, fourThreeRatio)]; break;
    default: rows = safeCount <= 2 ? [row(safeCount, safeCount === 2 ? 0.48 : 1, fourThreeRatio)] : [row(2, 0.48, fourThreeRatio), row(2, 0.48, fourThreeRatio)];
  }

  const used = rows.reduce((total, item) => total + item.slots.length, 0);
  if (used < safeCount) {
    rows = [...rows, row(safeCount - used, safeCount - used === 1 ? 1 : 0.48, safeCount - used === 1 ? landscapeRatio : fourThreeRatio)];
  }
  return { rows, columns: Math.max(...rows.map((item) => item.slots.length)), gap: _layout.gap };
}

export function getPhotoFrameAspectRatio(count: number, preset: PhotoLayoutPreset, index: number): number {
  const grid = getPhotoGrid(count, standardLayout, preset);
  let cursor = 0;
  for (const rowItem of grid.rows) {
    for (const slot of rowItem.slots) {
      if (cursor === index) return slot.aspectRatio;
      cursor += 1;
    }
  }
  return fourThreeRatio;
}
