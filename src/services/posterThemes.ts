import type {
  PosterAspectRatio,
  PosterData,
  PosterElement,
  PosterLayoutId,
  PosterThemeId,
} from '../types/app';

export interface PosterPalette {
  id: PosterThemeId;
  name: string;
  nameVi: string;
  isDark: boolean;
  bg: string;
  bgSecondary: string;
  surface: string;
  surfaceBorder: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  overlayColor: string;
  font: 'sans' | 'serif' | 'mono';
}

export const POSTER_PALETTES: Record<PosterThemeId, PosterPalette> = {
  editorial_dark: {
    id: 'editorial_dark',
    name: 'Editorial Noir',
    nameVi: 'Biên tập Tối',
    isDark: true,
    bg: '#0D1017',
    bgSecondary: '#1B2230',
    surface: 'rgba(18, 23, 33, 0.84)',
    surfaceBorder: 'rgba(255,255,255,0.16)',
    text: '#F7F9FC',
    muted: '#B4C0D4',
    accent: '#E87342',
    accentText: '#FFFFFF',
    overlayColor: '#0A0D14',
    font: 'sans',
  },
  neon_pulse: {
    id: 'neon_pulse',
    name: 'Electric Cyan',
    nameVi: 'Xanh Điện Năng',
    isDark: true,
    bg: '#08121E',
    bgSecondary: '#0F253B',
    surface: 'rgba(12, 31, 50, 0.84)',
    surfaceBorder: 'rgba(56,189,248,0.28)',
    text: '#F0F9FF',
    muted: '#99C7E8',
    accent: '#38BDF8',
    accentText: '#071522',
    overlayColor: '#060F1A',
    font: 'sans',
  },
  ivory_gallery: {
    id: 'ivory_gallery',
    name: 'Ivory Gallery',
    nameVi: 'Triển lãm Ngà',
    isDark: false,
    bg: '#FAF6EE',
    bgSecondary: '#EFE6D5',
    surface: 'rgba(255, 252, 246, 0.9)',
    surfaceBorder: 'rgba(24,20,16,0.14)',
    text: '#171411',
    muted: '#5D5348',
    accent: '#C44D34',
    accentText: '#FFFFFF',
    overlayColor: '#1B1612',
    font: 'serif',
  },
  botanical_fresh: {
    id: 'botanical_fresh',
    name: 'Botanical Sage',
    nameVi: 'Thảo mộc Tươi',
    isDark: false,
    bg: '#EFF6F1',
    bgSecondary: '#DDECE2',
    surface: 'rgba(248, 253, 249, 0.9)',
    surfaceBorder: 'rgba(19,42,29,0.14)',
    text: '#11261B',
    muted: '#426451',
    accent: '#1D7C4D',
    accentText: '#FFFFFF',
    overlayColor: '#0D2016',
    font: 'sans',
  },
  sunset_terracotta: {
    id: 'sunset_terracotta',
    name: 'Sunset Clay',
    nameVi: 'Hoàng hôn Đất nung',
    isDark: false,
    bg: '#F8EFE6',
    bgSecondary: '#ECDACA',
    surface: 'rgba(255, 249, 243, 0.9)',
    surfaceBorder: 'rgba(42,28,20,0.14)',
    text: '#231914',
    muted: '#6B584A',
    accent: '#C4552D',
    accentText: '#FFFFFF',
    overlayColor: '#23160F',
    font: 'serif',
  },
  ocean_cinema: {
    id: 'ocean_cinema',
    name: 'Cinema Deep',
    nameVi: 'Điện ảnh Đại dương',
    isDark: true,
    bg: '#091421',
    bgSecondary: '#14293F',
    surface: 'rgba(14, 30, 48, 0.85)',
    surfaceBorder: 'rgba(255,255,255,0.16)',
    text: '#F4F8FF',
    muted: '#A3BDD8',
    accent: '#F59E0B',
    accentText: '#141005',
    overlayColor: '#07101B',
    font: 'sans',
  },
  swiss_bold: {
    id: 'swiss_bold',
    name: 'Swiss Graphic',
    nameVi: 'Đồ họa Thụy Sĩ',
    isDark: false,
    bg: '#FFFFFF',
    bgSecondary: '#F1F3F7',
    surface: 'rgba(255, 255, 255, 0.92)',
    surfaceBorder: 'rgba(15,20,30,0.15)',
    text: '#0F131A',
    muted: '#535D6F',
    accent: '#E11D48',
    accentText: '#FFFFFF',
    overlayColor: '#0E1219',
    font: 'sans',
  },
  midnight_gold: {
    id: 'midnight_gold',
    name: 'Midnight Emerald',
    nameVi: 'Đêm Ngọc Lục Bảo',
    isDark: true,
    bg: '#0B1618',
    bgSecondary: '#13272A',
    surface: 'rgba(15, 34, 38, 0.86)',
    surfaceBorder: 'rgba(52,211,153,0.22)',
    text: '#F2FAF7',
    muted: '#9ABBB3',
    accent: '#34D399',
    accentText: '#061A14',
    overlayColor: '#071113',
    font: 'sans',
  },
};

export const POSTER_THEME_LIST = Object.values(POSTER_PALETTES);

export function getPosterPalette(poster?: Partial<PosterData>): PosterPalette {
  const themeId: PosterThemeId =
    poster?.theme && poster.theme in POSTER_PALETTES ? poster.theme : 'editorial_dark';
  const base = POSTER_PALETTES[themeId];
  return {
    ...base,
    bg: poster?.bgColor || base.bg,
    bgSecondary: poster?.bgSecondary || base.bgSecondary,
    accent: poster?.accentColor || base.accent,
    text: poster?.textColor || base.text,
    muted: poster?.mutedColor || base.muted,
    surface: poster?.surfaceColor || base.surface,
    overlayColor: poster?.overlayColor || base.overlayColor,
  };
}

export interface AiPosterDraft {
  theme?: PosterThemeId;
  layout?: PosterLayoutId;
  badge?: string;
  headline: string;
  subtitle?: string;
  detailsTitle?: string;
  detailsBody?: string;
  ctaText?: string;
  footerNote?: string;
  backgroundImagePrompt?: string;
  backgroundImageUrl?: string;
  featureImagePrompt?: string;
  featureImageUrl?: string;
  bgColor?: string;
  bgSecondary?: string;
  accentColor?: string;
}

function pElId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 6)}`;
}

/**
 * Compiles a structured Poster draft into ratio-aware, non-overlapping PosterElements
 * tailored cleanly for 9:16 (vertical story), 1:1 (square), or 16:9 (widescreen banner).
 */
export function compilePosterDraft(
  draft: AiPosterDraft,
  ratio: PosterAspectRatio
): PosterData {
  const theme: PosterThemeId =
    draft.theme && draft.theme in POSTER_PALETTES ? draft.theme : 'editorial_dark';
  const layout: PosterLayoutId = draft.layout || 'hero_bleed';
  const pal = getPosterPalette({
    theme,
    bgColor: draft.bgColor,
    bgSecondary: draft.bgSecondary,
    accentColor: draft.accentColor,
  });

  const elements: PosterElement[] = [];
  const hasBgPhoto = Boolean(draft.backgroundImageUrl);
  // Over full-bleed photo scrim, always ensure bright crisp typography
  const heroText = layout === 'hero_bleed' && hasBgPhoto ? '#FFFFFF' : pal.text;
  const heroMuted = layout === 'hero_bleed' && hasBgPhoto ? 'rgba(241,245,255,0.86)' : pal.muted;
  const cardBg = layout === 'hero_bleed' && hasBgPhoto ? 'rgba(10,14,22,0.72)' : pal.surface;
  const cardText = layout === 'hero_bleed' && hasBgPhoto ? '#F8FAFC' : pal.text;

  if (layout === 'editorial_split' || layout === 'framed_showcase') {
    if (ratio === '9:16') {
      // Top framed hero photo (44% height), clean editorial typography below
      elements.push(
        {
          id: pElId('img'),
          kind: 'image',
          x: layout === 'framed_showcase' ? 7 : 0,
          y: layout === 'framed_showcase' ? 4.5 : 0,
          w: layout === 'framed_showcase' ? 86 : 100,
          h: layout === 'framed_showcase' ? 42 : 46,
          zIndex: 2,
          imageUrl: draft.featureImageUrl || draft.backgroundImageUrl || '',
          imagePrompt: draft.featureImagePrompt || draft.backgroundImagePrompt || draft.headline,
          imageFit: 'cover',
          borderRadius: layout === 'framed_showcase' ? 22 : 0,
        },
        {
          id: pElId('bdg'),
          kind: 'badge',
          x: 7,
          y: 50,
          w: 44,
          h: 4.2,
          zIndex: 4,
          text: (draft.badge || 'FEATURED').slice(0, 32),
          bgColor: pal.accent,
          textColor: pal.accentText,
          borderColor: pal.accent,
          fontSize: 13,
          fontWeight: 'bold',
          align: 'center',
        },
        {
          id: pElId('hdg'),
          kind: 'heading',
          x: 7,
          y: 56.5,
          w: 86,
          h: 15,
          zIndex: 4,
          text: draft.headline,
          textColor: pal.text,
          fontSize: 40,
          fontFamily: pal.font,
          fontWeight: 'bold',
          align: 'left',
        },
        {
          id: pElId('txt'),
          kind: 'text',
          x: 7,
          y: 72,
          w: 86,
          h: 8,
          zIndex: 4,
          text: draft.subtitle || '',
          textColor: pal.muted,
          fontSize: 18,
          fontFamily: pal.font,
          align: 'left',
        }
      );
      if (draft.detailsTitle || draft.detailsBody) {
        elements.push({
          id: pElId('crd'),
          kind: 'card',
          x: 7,
          y: 81,
          w: 86,
          h: 9.2,
          zIndex: 4,
          label: draft.detailsTitle || 'DETAILS',
          text: draft.detailsBody || '',
          bgColor: pal.surface,
          borderColor: pal.surfaceBorder,
          textColor: pal.text,
          accentColor: pal.accent,
          borderRadius: 16,
          fontSize: 15,
        });
      }
      if (draft.ctaText) {
        elements.push({
          id: pElId('cta'),
          kind: 'cta',
          x: 7,
          y: 91.8,
          w: 54,
          h: 4.8,
          zIndex: 5,
          text: draft.ctaText,
          bgColor: pal.accent,
          textColor: pal.accentText,
          fontSize: 15,
          fontWeight: 'bold',
          borderRadius: 999,
          align: 'center',
        });
      }
    } else if (ratio === '1:1') {
      // Square split: top photo + bottom copy OR left photo + right copy
      elements.push(
        {
          id: pElId('img'),
          kind: 'image',
          x: layout === 'framed_showcase' ? 6 : 0,
          y: layout === 'framed_showcase' ? 6 : 0,
          w: layout === 'framed_showcase' ? 88 : 100,
          h: layout === 'framed_showcase' ? 45 : 49,
          zIndex: 2,
          imageUrl: draft.featureImageUrl || draft.backgroundImageUrl || '',
          imagePrompt: draft.featureImagePrompt || draft.backgroundImagePrompt || draft.headline,
          imageFit: 'cover',
          borderRadius: layout === 'framed_showcase' ? 20 : 0,
        },
        {
          id: pElId('bdg'),
          kind: 'badge',
          x: 6,
          y: 54,
          w: 36,
          h: 5.4,
          zIndex: 4,
          text: (draft.badge || 'EVENT').slice(0, 32),
          bgColor: pal.accent,
          textColor: pal.accentText,
          borderColor: pal.accent,
          fontSize: 12,
          fontWeight: 'bold',
          align: 'center',
        },
        {
          id: pElId('hdg'),
          kind: 'heading',
          x: 6,
          y: 61.5,
          w: 88,
          h: 15,
          zIndex: 4,
          text: draft.headline,
          textColor: pal.text,
          fontSize: 34,
          fontFamily: pal.font,
          fontWeight: 'bold',
          align: 'left',
        },
        {
          id: pElId('txt'),
          kind: 'text',
          x: 6,
          y: 77,
          w: 58,
          h: 12,
          zIndex: 4,
          text: draft.subtitle || draft.detailsBody || '',
          textColor: pal.muted,
          fontSize: 15,
          fontFamily: pal.font,
          align: 'left',
        }
      );
      if (draft.ctaText) {
        elements.push({
          id: pElId('cta'),
          kind: 'cta',
          x: 66,
          y: 80,
          w: 28,
          h: 8,
          zIndex: 5,
          text: draft.ctaText,
          bgColor: pal.accent,
          textColor: pal.accentText,
          fontSize: 14,
          fontWeight: 'bold',
          borderRadius: 999,
          align: 'center',
        });
      }
    } else {
      // 16:9 widescreen split: typography on left (52%), framed image on right (42%)
      elements.push(
        {
          id: pElId('bdg'),
          kind: 'badge',
          x: 5,
          y: 10,
          w: 24,
          h: 7.2,
          zIndex: 4,
          text: (draft.badge || 'SPOTLIGHT').slice(0, 32),
          bgColor: pal.accent,
          textColor: pal.accentText,
          borderColor: pal.accent,
          fontSize: 12,
          fontWeight: 'bold',
          align: 'center',
        },
        {
          id: pElId('hdg'),
          kind: 'heading',
          x: 5,
          y: 19,
          w: 48,
          h: 26,
          zIndex: 4,
          text: draft.headline,
          textColor: pal.text,
          fontSize: 38,
          fontFamily: pal.font,
          fontWeight: 'bold',
          align: 'left',
        },
        {
          id: pElId('txt'),
          kind: 'text',
          x: 5,
          y: 47,
          w: 48,
          h: 18,
          zIndex: 4,
          text: draft.subtitle || '',
          textColor: pal.muted,
          fontSize: 15,
          fontFamily: pal.font,
          align: 'left',
        },
        {
          id: pElId('img'),
          kind: 'image',
          x: 56,
          y: 8,
          w: 39,
          h: 84,
          zIndex: 3,
          imageUrl: draft.featureImageUrl || draft.backgroundImageUrl || '',
          imagePrompt: draft.featureImagePrompt || draft.backgroundImagePrompt || draft.headline,
          imageFit: 'cover',
          borderRadius: 20,
        }
      );
      if (draft.detailsTitle || draft.detailsBody) {
        elements.push({
          id: pElId('crd'),
          kind: 'card',
          x: 5,
          y: 67,
          w: 32,
          h: 23,
          zIndex: 4,
          label: draft.detailsTitle || 'DETAILS',
          text: draft.detailsBody || '',
          bgColor: pal.surface,
          borderColor: pal.surfaceBorder,
          textColor: pal.text,
          accentColor: pal.accent,
          borderRadius: 14,
          fontSize: 13,
        });
      }
      if (draft.ctaText) {
        elements.push({
          id: pElId('cta'),
          kind: 'cta',
          x: draft.detailsTitle || draft.detailsBody ? 38.5 : 5,
          y: 72.5,
          w: 15,
          h: 11,
          zIndex: 5,
          text: draft.ctaText,
          bgColor: pal.accent,
          textColor: pal.accentText,
          fontSize: 13,
          fontWeight: 'bold',
          borderRadius: 999,
          align: 'center',
        });
      }
    }

    return {
      aspectRatio: ratio,
      theme,
      layout,
      bgColor: pal.bg,
      bgSecondary: pal.bgSecondary,
      accentColor: pal.accent,
      textColor: pal.text,
      mutedColor: pal.muted,
      surfaceColor: pal.surface,
      overlayColor: pal.overlayColor,
      overlayOpacity: 0,
      backgroundImageUrl: undefined,
      backgroundImagePrompt: draft.backgroundImagePrompt,
      backgroundFit: 'cover',
      elements,
    };
  }

  // Default: 'hero_bleed' or 'bold_type' (full-bleed hero backdrop photo + bold layered typography)
  if (ratio === '9:16') {
    elements.push(
      {
        id: pElId('bdg'),
        kind: 'badge',
        x: 8,
        y: 7,
        w: 44,
        h: 4.4,
        zIndex: 4,
        text: (draft.badge || 'SPECIAL EDITION').slice(0, 32),
        bgColor: pal.accent,
        textColor: pal.accentText,
        borderColor: pal.accent,
        fontSize: 13,
        fontWeight: 'bold',
        align: 'center',
      },
      {
        id: pElId('hdg'),
        kind: 'heading',
        x: 8,
        y: 44,
        w: 84,
        h: 21,
        zIndex: 4,
        text: draft.headline,
        textColor: heroText,
        fontSize: 44,
        fontFamily: pal.font,
        fontWeight: 'bold',
        align: 'left',
      },
      {
        id: pElId('txt'),
        kind: 'text',
        x: 8,
        y: 66,
        w: 82,
        h: 9,
        zIndex: 4,
        text: draft.subtitle || '',
        textColor: heroMuted,
        fontSize: 18,
        fontFamily: pal.font,
        align: 'left',
      }
    );
    if (draft.detailsTitle || draft.detailsBody) {
      elements.push({
        id: pElId('crd'),
        kind: 'card',
        x: 8,
        y: 76.5,
        w: 84,
        h: 10.5,
        zIndex: 4,
        label: draft.detailsTitle || 'INFO',
        text: draft.detailsBody || '',
        bgColor: cardBg,
        borderColor: pal.surfaceBorder,
        textColor: cardText,
        accentColor: pal.accent,
        borderRadius: 16,
        fontSize: 15,
      });
    }
    if (draft.ctaText) {
      elements.push({
        id: pElId('cta'),
        kind: 'cta',
        x: 8,
        y: 89.5,
        w: 54,
        h: 5.2,
        zIndex: 5,
        text: draft.ctaText,
        bgColor: pal.accent,
        textColor: pal.accentText,
        fontSize: 15,
        fontWeight: 'bold',
        borderRadius: 999,
        align: 'center',
      });
    }
  } else if (ratio === '1:1') {
    elements.push(
      {
        id: pElId('bdg'),
        kind: 'badge',
        x: 7,
        y: 8,
        w: 36,
        h: 6,
        zIndex: 4,
        text: (draft.badge || 'SPOTLIGHT').slice(0, 32),
        bgColor: pal.accent,
        textColor: pal.accentText,
        borderColor: pal.accent,
        fontSize: 13,
        fontWeight: 'bold',
        align: 'center',
      },
      {
        id: pElId('hdg'),
        kind: 'heading',
        x: 7,
        y: 38,
        w: 86,
        h: 24,
        zIndex: 4,
        text: draft.headline,
        textColor: heroText,
        fontSize: 42,
        fontFamily: pal.font,
        fontWeight: 'bold',
        align: 'left',
      },
      {
        id: pElId('txt'),
        kind: 'text',
        x: 7,
        y: 63,
        w: 84,
        h: 11,
        zIndex: 4,
        text: draft.subtitle || '',
        textColor: heroMuted,
        fontSize: 17,
        fontFamily: pal.font,
        align: 'left',
      }
    );
    if (draft.detailsTitle || draft.detailsBody) {
      elements.push({
        id: pElId('crd'),
        kind: 'card',
        x: 7,
        y: 76,
        w: 55,
        h: 15,
        zIndex: 4,
        label: draft.detailsTitle || 'DETAILS',
        text: draft.detailsBody || '',
        bgColor: cardBg,
        borderColor: pal.surfaceBorder,
        textColor: cardText,
        accentColor: pal.accent,
        borderRadius: 15,
        fontSize: 14,
      });
    }
    if (draft.ctaText) {
      elements.push({
        id: pElId('cta'),
        kind: 'cta',
        x: 65,
        y: 80,
        w: 28,
        h: 8.5,
        zIndex: 5,
        text: draft.ctaText,
        bgColor: pal.accent,
        textColor: pal.accentText,
        fontSize: 14,
        fontWeight: 'bold',
        borderRadius: 999,
        align: 'center',
      });
    }
  } else {
    // 16:9 full-bleed widescreen banner
    elements.push(
      {
        id: pElId('bdg'),
        kind: 'badge',
        x: 6,
        y: 9,
        w: 25,
        h: 7.5,
        zIndex: 4,
        text: (draft.badge || 'FEATURED').slice(0, 32),
        bgColor: pal.accent,
        textColor: pal.accentText,
        borderColor: pal.accent,
        fontSize: 12,
        fontWeight: 'bold',
        align: 'center',
      },
      {
        id: pElId('hdg'),
        kind: 'heading',
        x: 6,
        y: 19.5,
        w: 68,
        h: 26,
        zIndex: 4,
        text: draft.headline,
        textColor: heroText,
        fontSize: 42,
        fontFamily: pal.font,
        fontWeight: 'bold',
        align: 'left',
      },
      {
        id: pElId('txt'),
        kind: 'text',
        x: 6,
        y: 47.5,
        w: 66,
        h: 18,
        zIndex: 4,
        text: draft.subtitle || '',
        textColor: heroMuted,
        fontSize: 15.5,
        fontFamily: pal.font,
        align: 'left',
      }
    );
    if (draft.detailsTitle || draft.detailsBody) {
      elements.push({
        id: pElId('crd'),
        kind: 'card',
        x: 6,
        y: 68,
        w: 48,
        h: 23,
        zIndex: 4,
        label: draft.detailsTitle || 'INFO',
        text: draft.detailsBody || '',
        bgColor: cardBg,
        borderColor: pal.surfaceBorder,
        textColor: cardText,
        accentColor: pal.accent,
        borderRadius: 15,
        fontSize: 13.5,
      });
    }
    if (draft.ctaText) {
      elements.push({
        id: pElId('cta'),
        kind: 'cta',
        x: 57,
        y: 73.5,
        w: 23,
        h: 11.5,
        zIndex: 5,
        text: draft.ctaText,
        bgColor: pal.accent,
        textColor: pal.accentText,
        fontSize: 13.5,
        fontWeight: 'bold',
        borderRadius: 999,
        align: 'center',
      });
    }
  }

  return {
    aspectRatio: ratio,
    theme,
    layout,
    bgColor: pal.bg,
    bgSecondary: pal.bgSecondary,
    accentColor: pal.accent,
    textColor: pal.text,
    mutedColor: pal.muted,
    surfaceColor: pal.surface,
    overlayColor: pal.overlayColor,
    overlayOpacity: layout === 'bold_type' ? 0.15 : hasBgPhoto ? 0.56 : 0.18,
    backgroundImageUrl: layout === 'bold_type' ? undefined : draft.backgroundImageUrl,
    backgroundImagePrompt: draft.backgroundImagePrompt || draft.headline,
    backgroundFit: 'cover',
    elements,
  };
}

/**
 * Reflows an existing Poster cleanly when switching between 9:16, 1:1, and 16:9
 * while preserving EVERY user edit to text, images, colors, and custom elements.
 */
export function adaptPosterToRatio(poster: PosterData, targetRatio: PosterAspectRatio): PosterData {
  if (poster.aspectRatio === targetRatio) return poster;

  const byKind = (k: PosterElement['kind']) => poster.elements.filter((e) => e.kind === k);
  const badge = byKind('badge')[0];
  const heading = byKind('heading')[0];
  const text = byKind('text')[0];
  const card = byKind('card')[0];
  const cta = byKind('cta')[0];
  const primaryImg = byKind('image')[0];

  const isSplit = poster.layout === 'editorial_split' || poster.layout === 'framed_showcase';
  const rebuilt = compilePosterDraft(
    {
      theme: poster.theme,
      layout: poster.layout || (primaryImg && !poster.backgroundImageUrl ? 'framed_showcase' : 'hero_bleed'),
      badge: badge?.text,
      headline: heading?.text || 'Poster Headline',
      subtitle: text?.text,
      detailsTitle: card?.label,
      detailsBody: card?.text,
      ctaText: cta?.text,
      backgroundImageUrl: poster.backgroundImageUrl,
      backgroundImagePrompt: poster.backgroundImagePrompt,
      featureImageUrl: primaryImg?.imageUrl,
      featureImagePrompt: primaryImg?.imagePrompt,
      bgColor: poster.bgColor,
      bgSecondary: poster.bgSecondary,
      accentColor: poster.accentColor,
    },
    targetRatio
  );

  // Preserve custom styling (fonts, custom text colors, custom image fit/radius) from original elements
  const mappedIds = new Set<string>();
  const mergedElements = rebuilt.elements.map((newEl) => {
    const orig = poster.elements.find((o) => o.kind === newEl.kind && !mappedIds.has(o.id));
    if (!orig) return newEl;
    mappedIds.add(orig.id);
    return {
      ...newEl,
      id: orig.id,
      text: orig.text ?? newEl.text,
      label: orig.label ?? newEl.label,
      imageUrl: orig.imageUrl ?? newEl.imageUrl,
      imagePrompt: orig.imagePrompt ?? newEl.imagePrompt,
      imageFit: orig.imageFit ?? newEl.imageFit,
      fontFamily: orig.fontFamily ?? newEl.fontFamily,
      fontWeight: orig.fontWeight ?? newEl.fontWeight,
      italic: orig.italic ?? newEl.italic,
      align: orig.align ?? newEl.align,
      textColor: orig.textColor ?? newEl.textColor,
      bgColor: orig.bgColor ?? newEl.bgColor,
      accentColor: orig.accentColor ?? newEl.accentColor,
      borderRadius: orig.borderRadius ?? newEl.borderRadius,
      opacity: orig.opacity ?? newEl.opacity,
    };
  });

  // Keep any extra user-inserted elements (extra images, extra text boxes, shapes) clamped neatly inside canvas
  const extras = poster.elements
    .filter((o) => !mappedIds.has(o.id))
    .map((o) => ({
      ...o,
      x: Math.max(2, Math.min(82, o.x)),
      y: Math.max(2, Math.min(82, o.y)),
      w: Math.min(92, o.w),
      h: Math.min(92, o.h),
    }));

  return {
    ...poster,
    aspectRatio: targetRatio,
    overlayOpacity: isSplit ? poster.overlayOpacity ?? 0 : poster.overlayOpacity ?? rebuilt.overlayOpacity,
    elements: [...mergedElements, ...extras],
  };
}

export function applyThemeToPoster(poster: PosterData, nextTheme: PosterThemeId): PosterData {
  const pal = POSTER_PALETTES[nextTheme];
  const overPhoto = Boolean(poster.backgroundImageUrl && (poster.overlayOpacity ?? 0.4) >= 0.3);
  const nextElements = poster.elements.map((el) => {
    if (el.kind === 'heading') {
      return { ...el, textColor: overPhoto ? '#FFFFFF' : pal.text, fontFamily: pal.font };
    }
    if (el.kind === 'text') {
      return { ...el, textColor: overPhoto ? 'rgba(241,245,255,0.88)' : pal.muted, fontFamily: pal.font };
    }
    if (el.kind === 'badge' || el.kind === 'cta') {
      return { ...el, bgColor: pal.accent, textColor: pal.accentText, borderColor: pal.accent };
    }
    if (el.kind === 'card') {
      return {
        ...el,
        bgColor: overPhoto ? 'rgba(10,14,22,0.72)' : pal.surface,
        borderColor: pal.surfaceBorder,
        textColor: overPhoto ? '#F8FAFC' : pal.text,
        accentColor: pal.accent,
      };
    }
    if (el.kind === 'shape') {
      return { ...el, bgColor: pal.accent };
    }
    return el;
  });

  return {
    ...poster,
    theme: nextTheme,
    bgColor: pal.bg,
    bgSecondary: pal.bgSecondary,
    accentColor: pal.accent,
    textColor: pal.text,
    mutedColor: pal.muted,
    surfaceColor: pal.surface,
    overlayColor: pal.overlayColor,
    elements: nextElements,
  };
}
