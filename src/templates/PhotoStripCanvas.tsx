import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import {
  BookOpen, Camera, Cloud, Film, Flower, Flower2, Heart, Newspaper,
  Plane, Sparkles, Star, Ticket, type LucideProps,
} from 'lucide-react-native';
import type { ComponentType } from 'react';
import { getPhotoGrid, type PhotoLayoutPreset, type TemplateDefinition, type TemplateDecoration } from './catalog';

export type CustomFrameSlot = { x: number; y: number; width: number; height: number };
export type CustomPhotoFrame = { uri: string; width: number; height: number; slots: CustomFrameSlot[]; name?: string };

export type EditablePhoto = {
  id: string;
  uri: string;
  width?: number;
  height?: number;
  source?: 'camera' | 'library';
  cropZoom?: number;
  cropX?: number;
  cropY?: number;
  fitMode?: 'cover' | 'contain';
  sticker?: string;
};

type Props = {
  template: TemplateDefinition;
  photos: EditablePhoto[];
  photoCount: number;
  caption: string;
  sticker: string;
  filterTint: string;
  showFrameNumbers?: boolean;
  headline?: string;
  printDate?: string;
  showDate?: boolean;
  customFrame?: CustomPhotoFrame | null;
  layoutPreset?: PhotoLayoutPreset;
};

const DECOR_ICONS: Record<TemplateDecoration, ComponentType<LucideProps>> = {
  kawaii: Heart,
  teddy: Star,
  garden: Flower2,
  travel: Plane,
  airline: Ticket,
  editorial: Newspaper,
  ticket: Ticket,
  film: Film,
  scrapbook: BookOpen,
  denim: Camera,
  romantic: Heart,
  summer: Flower,
};

const DOTS = Array.from({ length: 48 }, (_, index) => ({
  x: 14 + (index % 8) * 44,
  y: 18 + Math.floor(index / 8) * 52,
}));

function PatternLayer({ template, height }: { template: TemplateDefinition; height: number }) {
  const color = template.accent;
  const pattern = template.pattern;
  return (
    <Svg pointerEvents="none" width="100%" height="100%" viewBox={`0 0 340 ${height}`} preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
      {pattern === 'gingham-pink' || pattern === 'gingham-lavender' ? (
        <G opacity={0.14}>
          {Array.from({ length: 18 }, (_, index) => <Rect key={`v-${index}`} x={index * 20} y={0} width={10} height={height} fill={color}/>) }
          {Array.from({ length: Math.ceil(height / 20) }, (_, index) => <Rect key={`h-${index}`} x={0} y={index * 20} width={340} height={10} fill={color}/>) }
          <Path d={`M0 0H340V${height}H0Z`} fill="none" stroke={template.paper} strokeWidth="2"/>
        </G>
      ) : null}
      {pattern === 'clouds' ? (
        <G opacity={0.2} fill={template.paper}>
          {DOTS.filter((_, i) => i % 2 === 0).map((p, i) => <G key={i} transform={`translate(${p.x},${p.y})`}><Circle cx="0" cy="4" r="6"/><Circle cx="7" cy="0" r="9"/><Circle cx="16" cy="5" r="6"/><Rect x="0" y="4" width="16" height="7"/></G>)}
          <Path d={`M0 ${height * 0.18} Q85 ${height * 0.14} 170 ${height * 0.18} T340 ${height * 0.18}`} fill="none" stroke={color} strokeWidth="2"/>
        </G>
      ) : null}
      {pattern === 'ticket-perforation' || pattern === 'airline-grid' || pattern === 'ticket-lines' ? (
        <G opacity={0.26}>
          <Line x1="17" y1="0" x2="17" y2={height} stroke={color} strokeWidth="1" strokeDasharray="3 5"/>
          <Line x1="323" y1="0" x2="323" y2={height} stroke={color} strokeWidth="1" strokeDasharray="3 5"/>
          {Array.from({ length: Math.max(1, Math.floor(height / 26)) }, (_, index) => <Circle key={index} cx="17" cy={12 + index * 26} r="3" fill={template.background}/>) }
          {Array.from({ length: Math.max(1, Math.floor(height / 26)) }, (_, index) => <Circle key={index} cx="323" cy={12 + index * 26} r="3" fill={template.background}/>) }
          {pattern === 'airline-grid' ? <G><Line x1="28" y1="56" x2="312" y2="56" stroke={color} strokeWidth="1"/><Line x1="28" y1={height - 52} x2="312" y2={height - 52} stroke={color} strokeWidth="1"/></G> : null}
        </G>
      ) : null}
      {pattern === 'newspaper' ? (
        <G opacity={0.12}>
          {Array.from({ length: Math.floor(height / 15) }, (_, index) => <Line key={index} x1="18" y1={index * 15} x2="322" y2={index * 15} stroke={color} strokeWidth="0.8"/>) }
          <Rect x="18" y="12" width="304" height="35" fill="none" stroke={color} strokeWidth="1.5"/>
        </G>
      ) : null}
      {pattern === 'film-holes' ? (
        <G opacity={0.95}>
          <Rect x="0" y="0" width="17" height={height} fill="#101722"/>
          <Rect x="323" y="0" width="17" height={height} fill="#101722"/>
          {Array.from({ length: Math.ceil(height / 24) }, (_, index) => <G key={index}><Rect x="4" y={7 + index * 24} width="9" height="13" rx="2" fill="#EDE7D7"/><Rect x="327" y={7 + index * 24} width="9" height="13" rx="2" fill="#EDE7D7"/></G>)}
        </G>
      ) : null}
      {pattern === 'paper-collage' ? (
        <G opacity={0.2}>
          <Path d="M0 0H340V28Q310 38 280 27T220 28T160 27T100 28T40 26L0 30Z" fill={template.paper}/>
          <Path d={`M0 ${height - 27}Q45 ${height - 12} 90 ${height - 27}T180 ${height - 27}T270 ${height - 27}T340 ${height - 27}V${height}H0Z`} fill={template.paper}/>
          {DOTS.slice(0, 18).map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r="1.8" fill={color}/>) }
        </G>
      ) : null}
      {pattern === 'denim-stitch' ? (
        <G opacity={0.3}>
          {Array.from({ length: Math.ceil(height / 20) }, (_, index) => <Line key={index} x1="8" y1={index * 20} x2="332" y2={index * 20 - 13} stroke="#FFFFFF" strokeWidth="1" strokeDasharray="2 7"/>) }
          <Rect x="7" y="7" width="326" height={height - 14} rx="12" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="5 5"/>
        </G>
      ) : null}
      {pattern === 'letter-paper' ? (
        <G opacity={0.23}>
          {Array.from({ length: Math.floor(height / 24) }, (_, index) => <Line key={index} x1="18" y1={index * 24 + 18} x2="322" y2={index * 24 + 18} stroke={color} strokeWidth="0.8"/>) }
          <Path d="M18 42H322" stroke={color} strokeWidth="1.3" strokeDasharray="2 4"/>
        </G>
      ) : null}
      {pattern === 'summer-stamp' ? (
        <G opacity={0.2}>
          <Circle cx="300" cy="32" r="22" fill="none" stroke={color} strokeWidth="2"/>
          <Circle cx="300" cy="32" r="16" fill="none" stroke={color} strokeWidth="1"/>
          <Path d={`M0 ${height - 40}Q65 ${height - 62} 130 ${height - 40}T260 ${height - 40}T340 ${height - 40}`} fill="none" stroke={color} strokeWidth="3"/>
        </G>
      ) : null}
    </Svg>
  );
}

function CornerDecoration({ template, height }: { template: TemplateDefinition; height: number }) {
  const accent = template.accent;
  const secondary = template.accentSoft;
  return (
    <Svg pointerEvents="none" width="100%" height="100%" viewBox={`0 0 340 ${height}`} preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
      <G opacity={0.92}>
        {template.decoration === 'kawaii' || template.decoration === 'romantic' ? (
          <G>
            <Path d="M16 45C-4 24 13 10 32 30C51 10 68 24 48 45L32 58Z" fill={secondary} stroke={accent} strokeWidth="2"/>
            <Circle cx="32" cy="43" r="6" fill={accent}/>
            <Path d="M292 44C272 23 290 10 307 29C326 11 343 24 323 45L307 58Z" fill={secondary} stroke={accent} strokeWidth="2"/>
            <Circle cx="307" cy="43" r="6" fill={accent}/>
            <Path d={`M25 ${height - 22}l8 -14l8 14l14 2l-11 10l3 14l-14 -7l-13 7l3 -14l-11 -10Z`} fill={secondary} stroke={accent} strokeWidth="1.5"/>
            <Path d={`M305 ${height - 25}l6 -12l7 12l13 2l-10 9l2 13l-12 -6l-11 6l3 -13l-10 -9Z`} fill={secondary} stroke={accent} strokeWidth="1.5"/>
          </G>
        ) : null}
        {template.decoration === 'teddy' ? (
          <G>
            {[{ x: 28, y: 42 }, { x: 312, y: 42 }].map((p, i) => <G key={i} transform={`translate(${p.x},${p.y})`}>
              <Circle cx="-13" cy="-12" r="10" fill={secondary} stroke={accent} strokeWidth="2"/><Circle cx="13" cy="-12" r="10" fill={secondary} stroke={accent} strokeWidth="2"/>
              <Circle cx="0" cy="0" r="20" fill={secondary} stroke={accent} strokeWidth="2"/>
              <Circle cx="-7" cy="-2" r="2" fill={accent}/><Circle cx="7" cy="-2" r="2" fill={accent}/><Ellipse cx="0" cy="7" rx="6" ry="4" fill={template.paper}/>
            </G>)}
          </G>
        ) : null}
        {template.decoration === 'garden' ? (
          <G>
            {Array.from({ length: 5 }, (_, index) => <G key={index} transform={`translate(${28 + index * 70},${height - 31})`}>
              {[0, 1, 2, 3, 4].map((petal) => <Ellipse key={petal} cx="0" cy="-10" rx="4" ry="8" fill={secondary} stroke={accent} strokeWidth="1" transform={`rotate(${petal * 72})`}/>)}
              <Circle cx="0" cy="0" r="4" fill={accent}/>
            </G>)}
          </G>
        ) : null}
        {template.decoration === 'travel' || template.decoration === 'airline' || template.decoration === 'ticket' ? (
          <G>
            <Path d="M18 18h304" stroke={accent} strokeWidth="1.5" strokeDasharray="5 4"/>
            <Path d="M18 26h304" stroke={accent} strokeWidth="0.6" opacity="0.6"/>
            {Array.from({ length: 12 }, (_, index) => <Rect key={index} x={24 + index * 7} y={height - 19} width={index % 3 === 0 ? 3 : 1.5} height={index % 2 === 0 ? 14 : 9} fill={accent}/>) }
          </G>
        ) : null}
        {template.decoration === 'editorial' ? (
          <G>
            <Rect x="16" y="12" width="308" height="2.5" fill={accent}/>
            <Rect x="16" y="17" width="308" height="1" fill={accent}/>
            <Rect x="16" y={height - 24} width="308" height="2.5" fill={accent}/>
            <Rect x="16" y={height - 19} width="308" height="1" fill={accent}/>
          </G>
        ) : null}
        {template.decoration === 'film' ? (
          <G>
            <Rect x="20" y="18" width="300" height="2" fill={accent}/>
            <Rect x="20" y={height - 20} width="300" height="2" fill={accent}/>
          </G>
        ) : null}
        {template.decoration === 'scrapbook' || template.decoration === 'denim' ? (
          <G>
            <Path d="M12 34l48 -8l8 18l-48 8Z" fill={template.decoration === 'scrapbook' ? '#E8B1C8' : secondary} opacity="0.9"/>
            <Path d="M274 38l44 -9l8 18l-44 9Z" fill={template.decoration === 'scrapbook' ? '#EBCF8C' : secondary} opacity="0.9"/>
            <Path d={`M20 ${height - 42}l54 -7l6 16l-54 7Z`} fill={template.decoration === 'scrapbook' ? '#A9C8E3' : secondary} opacity="0.85"/>
          </G>
        ) : null}
        {template.decoration === 'summer' ? (
          <G>
            <Circle cx="300" cy="42" r="18" fill="#F6C65E" stroke={accent} strokeWidth="2"/>
            {Array.from({ length: 8 }, (_, index) => <Line key={index} x1="300" y1="15" x2="300" y2="8" stroke={accent} strokeWidth="2" transform={`rotate(${index * 45} 300 42)`}/>)}
          </G>
        ) : null}
      </G>
    </Svg>
  );
}


function ForegroundDecoration({ template, height }: { template: TemplateDefinition; height: number }) {
  const accent = template.accent;
  const soft = template.accentSoft;
  return (
    <Svg pointerEvents="none" width="100%" height="100%" viewBox={`0 0 340 ${height}`} preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
      {template.decoration === 'scrapbook' ? (
        <G>
          <Path d="M22 118l36 -7l7 18l-36 7Z" fill="#E8B1C8" opacity="0.88"/>
          <Path d="M278 118l36 -7l7 18l-36 7Z" fill="#E8D28F" opacity="0.9"/>
          <Path d={`M18 ${height - 118}l42 -8l7 19l-42 8Z`} fill="#A9C8E3" opacity="0.88"/>
          <Circle cx="306" cy="148" r="7" fill="#D891A7" opacity="0.9"/>
          <Path d="M300 148l6 -5l6 5l-6 5Z" fill="#FFFFFF"/>
        </G>
      ) : null}
      {template.decoration === 'kawaii' || template.decoration === 'romantic' ? (
        <G>
          <Path d="M24 122C12 111 19 101 30 111C41 101 48 111 36 122L30 128Z" fill={soft} stroke={accent} strokeWidth="1.4"/>
          <Path d={`M302 ${height - 116}C290 ${height - 127} 297 ${height - 137} 308 ${height - 127}C319 ${height - 137} 326 ${height - 127} 314 ${height - 116}L308 ${height - 110}Z`} fill={soft} stroke={accent} strokeWidth="1.4"/>
          <Circle cx="30" cy="119" r="2.5" fill={accent}/>
          <Circle cx="308" cy={height - 119} r="2.5" fill={accent}/>
        </G>
      ) : null}
      {template.decoration === 'teddy' ? (
        <G>
          <Circle cx="24" cy="128" r="8" fill={soft} stroke={accent} strokeWidth="1.4"/>
          <Circle cx="36" cy="128" r="8" fill={soft} stroke={accent} strokeWidth="1.4"/>
          <Circle cx="30" cy="137" r="12" fill={soft} stroke={accent} strokeWidth="1.4"/>
          <Circle cx="26" cy="135" r="1.7" fill={accent}/><Circle cx="34" cy="135" r="1.7" fill={accent}/>
          <Path d="M28 141q2 3 4 0" stroke={accent} strokeWidth="1.4" fill="none"/>
        </G>
      ) : null}
      {template.decoration === 'travel' || template.decoration === 'airline' || template.decoration === 'ticket' ? (
        <G>
          <Rect x="22" y="112" width="54" height="17" rx="3" fill={soft} stroke={accent} strokeWidth="1"/>
          <Path d="M29 120h40" stroke={accent} strokeWidth="1" strokeDasharray="2 2"/>
          <Rect x="264" y={height - 128} width="53" height="18" rx="3" fill={soft} stroke={accent} strokeWidth="1"/>
          <Path d={`M271 ${height - 119}h39`} stroke={accent} strokeWidth="1" strokeDasharray="2 2"/>
        </G>
      ) : null}
      {template.decoration === 'summer' ? (
        <G>
          <Circle cx="36" cy="128" r="12" fill="#F5C95C" stroke={accent} strokeWidth="1.5"/>
          <Circle cx="306" cy={height - 123} r="12" fill="#F5C95C" stroke={accent} strokeWidth="1.5"/>
          <Path d="M30 128q6 -7 12 0q-6 7 -12 0Z" fill="#FFF7D7"/>
          <Path d={`M300 ${height - 123}q6 -7 12 0q-6 7 -12 0Z`} fill="#FFF7D7"/>
        </G>
      ) : null}
      {template.decoration === 'film' ? (
        <G>
          <Rect x="23" y="116" width="7" height="7" rx="1" fill={accent}/>
          <Rect x="310" y={height - 125} width="7" height="7" rx="1" fill={accent}/>
        </G>
      ) : null}
      {template.decoration === 'denim' ? (
        <G>
          <Path d="M22 120l10 -8l10 8l-10 8Z" fill={soft} stroke={accent} strokeWidth="1.3"/>
          <Path d={`M300 ${height - 128}l10 -8l10 8l-10 8Z`} fill={soft} stroke={accent} strokeWidth="1.3"/>
        </G>
      ) : null}
    </Svg>
  );
}

function PhotoSlot({
  photo, index, template, filterTint, sticker, showFrameNumber,
}: {
  photo: EditablePhoto;
  index: number;
  template: TemplateDefinition;
  filterTint: string;
  sticker: string;
  showFrameNumber: boolean;
}) {
  const zoom = Math.max(1, Math.min(2.2, photo.cropZoom || 1));
  const offsetX = Math.max(-42, Math.min(42, photo.cropX || 0));
  const offsetY = Math.max(-42, Math.min(42, photo.cropY || 0));
  const frameStyle = template.frameStyle;
  return (
    <View style={[
      styles.photoSlot,
      { backgroundColor: template.paper, borderColor: template.border },
      frameStyle === 'ticket' && styles.ticketSlot,
      frameStyle === 'film' && styles.filmSlot,
      frameStyle === 'editorial' && styles.editorialSlot,
      frameStyle === 'polaroid' && styles.polaroidSlot,
      frameStyle === 'lace' && styles.laceSlot,
    ]}>
      <View style={[styles.photoViewport, { borderColor: template.border, borderRadius: frameStyle === 'editorial' ? 1 : 5 }]}>
        <Image
          source={{ uri: photo.uri }}
          resizeMode={photo.fitMode || 'cover'}
          style={[StyleSheet.absoluteFill, {
            transform: [
              { scale: zoom },
              { translateX: offsetX },
              { translateY: offsetY },
            ],
          }]}
        />
        {filterTint !== 'transparent' ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: filterTint }]} /> : null}
        {sticker ? <Text style={styles.photoSticker}>{sticker}</Text> : null}
      </View>
      <View style={styles.slotMeta}>
        <Text style={[styles.slotNumber, { color: template.accent }]}>{showFrameNumber ? String(index + 1).padStart(2, '0') : '•'}</Text>
        <Text style={[styles.slotLabel, { color: template.mutedText }]}>{photo.source === 'library' ? 'FROM GALLERY' : 'PHOTO BOOTH'}</Text>
        <Text style={[styles.slotCode, { color: template.accent }]}>{String(index + 11).padStart(3, '0')}</Text>
      </View>
      {frameStyle === 'ticket' ? <View style={[styles.ticketNotchLeft, { backgroundColor: template.background, borderColor: template.border }]} /> : null}
      {frameStyle === 'ticket' ? <View style={[styles.ticketNotchRight, { backgroundColor: template.background, borderColor: template.border }]} /> : null}
    </View>
  );
}

function HeaderIcon({ template }: { template: TemplateDefinition }) {
  const Icon = DECOR_ICONS[template.decoration];
  return (
    <View style={[styles.headerIcon, { backgroundColor: template.accentSoft, borderColor: template.border }]}>
      <Icon size={17} color={template.accent} strokeWidth={2.1}/>
    </View>
  );
}

export default function PhotoStripCanvas({
  template, photos, photoCount, caption, sticker, filterTint, showFrameNumbers = true, headline, printDate, showDate = true, customFrame, layoutPreset,
}: Props) {
  const visiblePhotos = photos.slice(0, Math.max(1, photoCount));
  const { width: windowWidth } = useWindowDimensions();
  const canvasWidth = Math.max(280, Math.min(340, windowWidth - 58));
  const grid = useMemo(() => getPhotoGrid(photoCount, template.slotLayout, customFrame ? undefined : layoutPreset), [photoCount, template.slotLayout, layoutPreset, customFrame]);
  const hasLayer = (id: string) => template.layers.some((layer) => layer.id === id);
  const headerHeight = 100;
  const footerHeight = 80;
  const gridContentWidth = canvasWidth - 26;
  const gridHeight = grid.rows.reduce((total, rowItem) => {
    const firstSlot = rowItem.slots[0];
    const totalWeight = rowItem.slots.reduce((sum, slot) => sum + slot.width, 0);
    const rowAvailableWidth = gridContentWidth - Math.max(0, rowItem.slots.length - 1) * template.slotLayout.gap;
    const firstSlotWidth = rowAvailableWidth * firstSlot.width / Math.max(0.001, totalWeight);
    return total + (firstSlotWidth / firstSlot.aspectRatio);
  }, 0) + Math.max(0, grid.rows.length - 1) * template.slotLayout.gap;
  const canvasHeight = headerHeight + gridHeight + footerHeight + 52;
  const Icon = DECOR_ICONS[template.decoration];
  const typographyLayer = template.layers.find((layer) => layer.type === 'typography');
  const titleStyle = typographyLayer?.type === 'typography' ? typographyLayer.titleStyle : 'display';

  if (customFrame) {
    const customHeight = Math.max(180, Math.round(canvasWidth * customFrame.height / Math.max(1, customFrame.width)));
    return (
      <View collapsable={false} style={[styles.customFrameCanvas, { width: canvasWidth, height: customHeight }]}>
        {customFrame.slots.map((slot, index) => {
          const photo = visiblePhotos[index];
          if (!photo) return null;
          const zoom = photo.cropZoom || 1;
          const offsetX = (photo.cropX || 0) * 0.75;
          const offsetY = (photo.cropY || 0) * 0.75;
          return (
            <View key={`${photo.id}-${index}`} style={{ position: 'absolute', left: slot.x * canvasWidth, top: slot.y * customHeight, width: slot.width * canvasWidth, height: slot.height * customHeight, overflow: 'hidden' }}>
              <Image source={{ uri: photo.uri }} resizeMode={photo.fitMode || 'cover'} style={[StyleSheet.absoluteFill, { transform: [{ scale: zoom }, { translateX: offsetX }, { translateY: offsetY }] }]}/>
              {filterTint !== 'transparent' ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: filterTint }]} /> : null}
              {photo.sticker || (index === 0 || index === visiblePhotos.length - 1 ? sticker : '') ? <Text style={styles.photoSticker}>{photo.sticker || sticker}</Text> : null}
            </View>
          );
        })}
        <Image source={{ uri: customFrame.uri }} resizeMode="stretch" style={StyleSheet.absoluteFill}/>
      </View>
    );
  }

  return (
    <View collapsable={false} style={[styles.canvas, { width: canvasWidth, height: canvasHeight, backgroundColor: template.background, borderColor: template.border }]}>
      {hasLayer('texture') ? <PatternLayer template={template} height={canvasHeight}/> : null}
      {hasLayer('decor-corners') || hasLayer('decor-header') || hasLayer('decor-footer') ? <CornerDecoration template={template} height={canvasHeight}/> : null}
      {hasLayer('typography') ? <View style={[styles.canvasHeader, { borderBottomColor: template.border }]}>
        <View style={styles.headerOverlineRow}>
          <HeaderIcon template={template}/>
          <Text style={[styles.canvasOverline, { color: template.accent }]}>{template.topLabel}</Text>
          <HeaderIcon template={template}/>
        </View>
        <Text style={[styles.canvasTitle, { color: template.text }, titleStyle === 'editorial' && styles.editorialTitle, titleStyle === 'ticket' && styles.ticketTitle, titleStyle === 'handwritten' && styles.handwrittenTitle]}>{headline?.trim() || template.header}</Text>
        <Text style={[styles.canvasSubTitle, { color: template.mutedText }]}>{template.bottomLabel}</Text>
      </View> : null}

      {hasLayer('photo-slots') ? <View style={[styles.photoGrid, { gap: template.slotLayout.gap }]}>
        {(() => {
          let photoIndex = 0;
          return grid.rows.map((rowItem, rowIndex) => (
            <View key={`layout-row-${rowIndex}`} style={[styles.photoGridRow, { gap: template.slotLayout.gap }]}>
              {rowItem.slots.map((slot) => {
                const index = photoIndex++;
                const photo = visiblePhotos[index];
                if (!photo) return <View key={`empty-${index}`} style={{ flex: slot.width, minWidth: 0, aspectRatio: slot.aspectRatio }} />;
                return (
                  <View key={photo.id} style={[styles.photoSlotWrap, { flex: slot.width, minWidth: 0, aspectRatio: slot.aspectRatio }] }>
                    <PhotoSlot
                      photo={photo}
                      index={index}
                      template={template}
                      filterTint="transparent"
                      sticker={photo.sticker || (index === 0 || index === visiblePhotos.length - 1 ? sticker : '')}
                      showFrameNumber={showFrameNumbers}
                    />
                  </View>
                );
              })}
            </View>
          ));
        })()}
      </View> : null}

      {hasLayer('decor-foreground') ? <ForegroundDecoration template={template} height={canvasHeight}/> : null}

      {hasLayer('typography') ? <View style={[styles.canvasFooter, { borderTopColor: template.border }]}>
        <View style={styles.footerOrnament}><Icon size={13} color={template.accent}/><View style={[styles.footerRule, { backgroundColor: template.border }]} /><Icon size={13} color={template.accent}/></View>
        <Text style={[styles.footerCaption, { color: template.text }]} numberOfLines={2}>{caption || 'little moments, big memories'}</Text>
        <Text style={[styles.footerMeta, { color: template.mutedText }]}>{template.footer}</Text>
        {showDate ? <Text style={[styles.footerDate, { color: template.accent }]}>{(printDate || new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })).toUpperCase()}  ·  POSEPOP STUDIO</Text> : null}
      </View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { width: 340, borderWidth: 5, borderRadius: 9, paddingHorizontal: 13, paddingTop: 12, paddingBottom: 10, overflow: 'hidden', alignItems: 'stretch' },
  customFrameCanvas: { position: 'relative', overflow: 'hidden', backgroundColor: '#F0F3F8', borderRadius: 12 },
  canvasHeader: { minHeight: 100, borderBottomWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, paddingBottom: 8, marginBottom: 10 },
  headerOverlineRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 6 },
  headerIcon: { width: 24, height: 24, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  canvasOverline: { fontSize: 7, fontWeight: '900', letterSpacing: 1.2, textAlign: 'center' },
  canvasTitle: { fontSize: 15, fontWeight: '900', letterSpacing: 0.2, textAlign: 'center' },
  editorialTitle: { fontFamily: 'Georgia', fontSize: 19, letterSpacing: 0.4 },
  ticketTitle: { fontFamily: 'Georgia', fontSize: 15, letterSpacing: 1.2 },
  handwrittenTitle: { fontStyle: 'italic', letterSpacing: 0.25 },
  canvasSubTitle: { fontSize: 6, fontWeight: '800', letterSpacing: 1.1, textAlign: 'center', marginTop: 5 },
  photoGrid: { flexDirection: 'column', alignItems: 'stretch' },
  photoGridRow: { width: '100%', flexDirection: 'row', justifyContent: 'center', alignItems: 'stretch' },
  photoSlotWrap: { minWidth: 0 },
  photoSlot: { flex: 1, width: '100%', height: '100%', padding: 5, borderWidth: 2, borderRadius: 7, overflow: 'hidden' },
  ticketSlot: { borderStyle: 'dashed', borderWidth: 1.5, borderRadius: 3 },
  filmSlot: { borderRadius: 1, borderWidth: 3, padding: 4 },
  editorialSlot: { borderRadius: 0, borderWidth: 1, padding: 3 },
  polaroidSlot: { borderRadius: 3, borderWidth: 2, padding: 5, paddingBottom: 7 },
  laceSlot: { borderRadius: 13, borderWidth: 2, borderStyle: 'dotted' },
  photoViewport: { flex: 1, minHeight: 50, overflow: 'hidden', borderWidth: 1.3, backgroundColor: '#CFD9E4' },
  photoSticker: { position: 'absolute', right: 5, top: 3, fontSize: 21, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.25)', textShadowRadius: 4 },
  slotMeta: { height: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  slotNumber: { fontSize: 7, fontWeight: '900' },
  slotLabel: { fontSize: 5, fontWeight: '800', letterSpacing: 0.6 },
  slotCode: { fontSize: 6, fontWeight: '900' },
  ticketNotchLeft: { position: 'absolute', left: -7, top: '48%', width: 14, height: 14, borderRightWidth: 1, borderRadius: 7 },
  ticketNotchRight: { position: 'absolute', right: -7, top: '48%', width: 14, height: 14, borderLeftWidth: 1, borderRadius: 7 },
  canvasFooter: { minHeight: 80, borderTopWidth: 1, marginTop: 10, paddingTop: 8, alignItems: 'center', justifyContent: 'center' },
  footerOrnament: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  footerRule: { width: 42, height: 1 },
  footerCaption: { fontSize: 11, fontWeight: '900', letterSpacing: 0.3, textAlign: 'center', maxWidth: '95%' },
  footerMeta: { fontSize: 6, fontWeight: '800', letterSpacing: 0.7, marginTop: 5, textAlign: 'center' },
  footerDate: { fontSize: 5.5, fontWeight: '800', letterSpacing: 0.7, marginTop: 4 },
});
