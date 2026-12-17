import type {
  CellStyle,
  CustomSlideDesign,
  SheetData,
  SheetTab,
  SheetThemeId,
  SlideData,
  SlideElement,
  SlideLayout,
  SlideThemeId,
  WordBlock,
  WordDocData,
  WordThemeId,
} from '../types/app';

/* ==========================================================================
   1. Curated Presentation Themes + Custom Design Contrast Safeguards
   ========================================================================== */

export interface SlidePalette {
  id: Exclude<SlideThemeId, 'paper' | 'sand'>;
  name: string;
  nameVi: string;
  isDark: boolean;
  bg: string;
  bgSecondary: string;
  bgGradient: string;
  surface: string;
  surfaceBorder: string;
  text: string;
  muted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  font: 'sans' | 'serif' | 'mono';
}

export const SLIDE_PALETTES: Record<Exclude<SlideThemeId, 'paper' | 'sand'>, SlidePalette> = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Amber',
    nameVi: 'Obsidian Hổ phách',
    isDark: true,
    bg: '#0E1117',
    bgSecondary: '#181E2A',
    bgGradient: 'linear-gradient(145deg, #0E1117 0%, #181E2A 100%)',
    surface: '#19202C',
    surfaceBorder: 'rgba(255,255,255,0.12)',
    text: '#F5F7FB',
    muted: '#9AA6BC',
    accent: '#E67A45',
    accentSoft: 'rgba(230,122,69,0.16)',
    accentText: '#FFFFFF',
    font: 'sans',
  },
  editorial: {
    id: 'editorial',
    name: 'Editorial Ivory',
    nameVi: 'Giấy Ngà Biên tập',
    isDark: false,
    bg: '#FAF7F1',
    bgSecondary: '#F1E9DC',
    bgGradient: 'linear-gradient(145deg, #FCFBF8 0%, #F1E9DC 100%)',
    surface: '#EFE8DA',
    surfaceBorder: 'rgba(24,22,18,0.12)',
    text: '#171512',
    muted: '#5F574C',
    accent: '#C74E32',
    accentSoft: 'rgba(199,78,50,0.12)',
    accentText: '#FFFFFF',
    font: 'serif',
  },
  ocean: {
    id: 'ocean',
    name: 'Ocean Cobalt',
    nameVi: 'Đại dương Cobalt',
    isDark: true,
    bg: '#0A1727',
    bgSecondary: '#122844',
    bgGradient: 'linear-gradient(145deg, #091423 0%, #122844 100%)',
    surface: '#132A45',
    surfaceBorder: 'rgba(148,205,255,0.16)',
    text: '#F1F7FF',
    muted: '#9AB8D8',
    accent: '#38BDF8',
    accentSoft: 'rgba(56,189,248,0.16)',
    accentText: '#071521',
    font: 'sans',
  },
  botanical: {
    id: 'botanical',
    name: 'Emerald Botanical',
    nameVi: 'Xanh Thảo mộc',
    isDark: false,
    bg: '#F2F7F3',
    bgSecondary: '#E3EFE6',
    bgGradient: 'linear-gradient(145deg, #F6FAF7 0%, #E3EFE6 100%)',
    surface: '#E4EFE7',
    surfaceBorder: 'rgba(19,38,27,0.12)',
    text: '#13261B',
    muted: '#4B6956',
    accent: '#1E7E4E',
    accentSoft: 'rgba(30,126,78,0.12)',
    accentText: '#FFFFFF',
    font: 'sans',
  },
  slate: {
    id: 'slate',
    name: 'Executive Slate',
    nameVi: 'Xám Doanh nghiệp',
    isDark: true,
    bg: '#151E2C',
    bgSecondary: '#1F2C40',
    bgGradient: 'linear-gradient(145deg, #131B28 0%, #1F2C40 100%)',
    surface: '#212E43',
    surfaceBorder: 'rgba(255,255,255,0.12)',
    text: '#F2F6FC',
    muted: '#9FB1C8',
    accent: '#4D8EF7',
    accentSoft: 'rgba(77,142,247,0.18)',
    accentText: '#FFFFFF',
    font: 'sans',
  },
  terracotta: {
    id: 'terracotta',
    name: 'Warm Sand Clay',
    nameVi: 'Cát Ấm Đất nung',
    isDark: false,
    bg: '#F6EFE6',
    bgSecondary: '#EADFD0',
    bgGradient: 'linear-gradient(145deg, #FAF5EE 0%, #EADFD0 100%)',
    surface: '#ECE1D3',
    surfaceBorder: 'rgba(34,27,21,0.12)',
    text: '#221B15',
    muted: '#6B5C4E',
    accent: '#B55D37',
    accentSoft: 'rgba(181,93,55,0.13)',
    accentText: '#FFFFFF',
    font: 'serif',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Mint',
    nameVi: 'Đêm Xanh Bạc hà',
    isDark: true,
    bg: '#0E1520',
    bgSecondary: '#162433',
    bgGradient: 'linear-gradient(145deg, #0D141F 0%, #162433 100%)',
    surface: '#192938',
    surfaceBorder: 'rgba(52,211,153,0.18)',
    text: '#F3FAF7',
    muted: '#9BB7B0',
    accent: '#34D399',
    accentSoft: 'rgba(52,211,153,0.15)',
    accentText: '#071B15',
    font: 'sans',
  },
  minimal: {
    id: 'minimal',
    name: 'Swiss Minimal',
    nameVi: 'Tối giản Thụy Sĩ',
    isDark: false,
    bg: '#FFFFFF',
    bgSecondary: '#F4F6F9',
    bgGradient: 'linear-gradient(145deg, #FFFFFF 0%, #F4F6F9 100%)',
    surface: '#F2F4F8',
    surfaceBorder: 'rgba(15,20,30,0.12)',
    text: '#101318',
    muted: '#5A6474',
    accent: '#181C24',
    accentSoft: 'rgba(24,28,36,0.08)',
    accentText: '#FFFFFF',
    font: 'sans',
  },
};

export const SLIDE_THEME_LIST = Object.values(SLIDE_PALETTES);

function isHexColor(c?: string): c is string {
  return Boolean(c && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c.trim()));
}

function expandHex(hex: string): string {
  const h = hex.trim();
  if (h.length === 4) {
    return `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`.toUpperCase();
  }
  return h.toUpperCase();
}

function hexToRgb(hex: string): [number, number, number] {
  const full = expandHex(hex);
  const n = parseInt(full.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

function hexAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function shiftHexLightness(hex: string, delta: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v + delta)));
  const toH = (v: number) => clamp(v).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`.toUpperCase();
}

export function normalizeSlideTheme(theme?: SlideThemeId): Exclude<SlideThemeId, 'paper' | 'sand'> {
  if (!theme) return 'obsidian';
  if (theme === 'paper') return 'editorial';
  if (theme === 'sand') return 'terracotta';
  if (theme in SLIDE_PALETTES) return theme as Exclude<SlideThemeId, 'paper' | 'sand'>;
  return 'obsidian';
}

export function sanitizeCustomDesign(raw: unknown): CustomSlideDesign | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const bg = typeof obj.bg === 'string' && isHexColor(obj.bg) ? expandHex(obj.bg) : undefined;
  const accent = typeof obj.accent === 'string' && isHexColor(obj.accent) ? expandHex(obj.accent) : undefined;
  if (!bg || !accent) return undefined;

  const isDark = typeof obj.isDark === 'boolean' ? obj.isDark : relativeLuminance(bg) < 0.32;
  const bgSecondary =
    typeof obj.bgSecondary === 'string' && isHexColor(obj.bgSecondary)
      ? expandHex(obj.bgSecondary)
      : shiftHexLightness(bg, isDark ? 14 : -12);
  const surface =
    typeof obj.surface === 'string' && isHexColor(obj.surface)
      ? expandHex(obj.surface)
      : shiftHexLightness(bg, isDark ? 18 : -10);

  let text =
    typeof obj.text === 'string' && isHexColor(obj.text)
      ? expandHex(obj.text)
      : isDark
      ? '#F5F7FB'
      : '#14171F';
  if (contrastRatio(bg, text) < 4.5) {
    text = isDark ? '#F5F7FB' : '#12151C';
  }

  let muted =
    typeof obj.muted === 'string' && isHexColor(obj.muted)
      ? expandHex(obj.muted)
      : isDark
      ? '#A3B1C6'
      : '#555E6D';
  if (contrastRatio(bg, muted) < 3.0) {
    muted = isDark ? '#A8B6CC' : '#4E5868';
  }

  const fontRaw = obj.font;
  const font: 'sans' | 'serif' | 'mono' =
    fontRaw === 'serif' || fontRaw === 'mono' ? fontRaw : 'sans';

  return {
    bg,
    bgSecondary,
    surface,
    text,
    muted,
    accent,
    isDark,
    font,
    styleLabel: typeof obj.styleLabel === 'string' ? obj.styleLabel.trim().slice(0, 42) : undefined,
  };
}

export function getSlidePalette(
  theme?: SlideThemeId,
  customAccent?: string,
  customBg?: string,
  customDesign?: CustomSlideDesign
): SlidePalette {
  const base = SLIDE_PALETTES[normalizeSlideTheme(theme)];

  if (customDesign && isHexColor(customDesign.bg) && isHexColor(customDesign.accent)) {
    const bg = isHexColor(customBg) ? expandHex(customBg) : expandHex(customDesign.bg);
    const isDark = customDesign.isDark ?? relativeLuminance(bg) < 0.32;
    const bgSecondary = isHexColor(customDesign.bgSecondary)
      ? expandHex(customDesign.bgSecondary)
      : shiftHexLightness(bg, isDark ? 14 : -12);
    const accent = isHexColor(customAccent) ? expandHex(customAccent) : expandHex(customDesign.accent);
    const surface = isHexColor(customDesign.surface)
      ? expandHex(customDesign.surface)
      : shiftHexLightness(bg, isDark ? 18 : -10);
    const text =
      isHexColor(customDesign.text) && contrastRatio(bg, customDesign.text) >= 4.5
        ? expandHex(customDesign.text)
        : isDark
        ? '#F5F7FB'
        : '#12151C';
    const muted =
      isHexColor(customDesign.muted) && contrastRatio(bg, customDesign.muted) >= 3.0
        ? expandHex(customDesign.muted)
        : isDark
        ? '#A6B4C8'
        : '#535D6C';

    return {
      ...base,
      isDark,
      bg,
      bgSecondary,
      bgGradient: isHexColor(customBg)
        ? bg
        : `linear-gradient(145deg, ${bg} 0%, ${bgSecondary} 100%)`,
      surface,
      surfaceBorder: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,20,30,0.12)',
      text,
      muted,
      accent,
      accentSoft: hexAlpha(accent, isDark ? 0.17 : 0.12),
      accentText: relativeLuminance(accent) > 0.45 ? '#0B111A' : '#FFFFFF',
      font: customDesign.font || base.font,
    };
  }

  return {
    ...base,
    bg: customBg || base.bg,
    bgGradient: customBg ? customBg : base.bgGradient,
    accent: customAccent || base.accent,
    accentSoft: isHexColor(customAccent) ? hexAlpha(customAccent, base.isDark ? 0.17 : 0.12) : base.accentSoft,
  };
}

/* ==========================================================================
   2. Canva-Style Structured Slide -> SlideElement[] Compiler (Quote Removed, AI Images Built-In!)
   ========================================================================== */

export interface AiSlideDraft {
  layout?: SlideLayout | 'quote';
  eyebrow?: string;
  title: string;
  subtitle?: string;
  bullets?: string[];
  cards?: Array<{ title: string; body: string; tag?: string }>;
  metrics?: Array<{ value: string; label: string; note?: string }>;
  steps?: Array<{ step?: string; title: string; body: string }>;
  columns?: Array<{ title: string; points: string[] }>;
  progressItems?: Array<{ label: string; value: number }>;
  callout?: string;
  notes?: string;
  imagePrompt?: string;
  imageUrl?: string;
  imageSide?: 'left' | 'right';
}

function elId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 6)}`;
}

export function compileDraftToSlide(
  draft: AiSlideDraft,
  theme: SlideThemeId,
  index: number,
  customDesign?: CustomSlideDesign
): SlideData {
  const normTheme = normalizeSlideTheme(theme);
  const pal = getSlidePalette(normTheme, undefined, undefined, customDesign);

  // Gracefully map any deprecated legacy 'quote' layout to 'content'
  let layout: SlideLayout =
    draft.layout && draft.layout !== 'quote'
      ? draft.layout
      : index === 0
      ? draft.imageUrl || draft.imagePrompt
        ? 'visual_hero'
        : 'hero'
      : draft.imageUrl || draft.imagePrompt
      ? 'visual_split'
      : 'content';

  // If image is attached on plain hero/content, upgrade to visual variant automatically
  if (layout === 'hero' && (draft.imageUrl || draft.imagePrompt)) {
    layout = 'visual_hero';
  }

  const elements: SlideElement[] = [];
  const eyebrowText = (draft.eyebrow || (index === 0 ? 'PRESENTATION' : `SECTION ${String(index + 1).padStart(2, '0')}`)).slice(0, 42);
  const cleanBullets = (draft.bullets || []).map((b) => b.trim()).filter(Boolean).slice(0, 5);

  if (layout === 'visual_hero') {
    elements.push(
      {
        id: elId('shp'),
        kind: 'shape',
        shapeType: 'circle',
        x: 68,
        y: -18,
        w: 40,
        h: 72,
        zIndex: 1,
        bgColor: pal.accent,
        opacity: 0.14,
      },
      {
        id: elId('shp'),
        kind: 'shape',
        shapeType: 'rect',
        x: 5,
        y: 9,
        w: 7,
        h: 1.2,
        zIndex: 2,
        bgColor: pal.accent,
        borderRadius: 99,
      },
      {
        id: elId('bdg'),
        kind: 'badge',
        x: 5,
        y: 13.5,
        w: 26,
        h: 6.4,
        zIndex: 3,
        text: eyebrowText,
        bgColor: pal.accentSoft,
        textColor: pal.accent,
        borderColor: pal.accent,
        fontSize: 10,
        fontWeight: 'bold',
      },
      {
        id: elId('hdg'),
        kind: 'heading',
        x: 5,
        y: 22.5,
        w: 50,
        h: 25,
        zIndex: 4,
        text: draft.title || 'Presentation Title',
        textColor: pal.text,
        fontSize: 32,
        fontFamily: pal.font,
        fontWeight: 'bold',
        align: 'left',
      },
      {
        id: elId('txt'),
        kind: 'text',
        x: 5,
        y: 49,
        w: 50,
        h: 21,
        zIndex: 4,
        text: draft.subtitle || cleanBullets[0] || '',
        textColor: pal.muted,
        fontSize: 14,
        fontFamily: pal.font,
        align: 'left',
      }
    );

    if (draft.callout || cleanBullets.length > 0) {
      elements.push({
        id: elId('crd'),
        kind: 'card',
        x: 5,
        y: 73,
        w: 49,
        h: 17,
        zIndex: 4,
        label: eyebrowText,
        text: draft.callout || cleanBullets.slice(0, 2).join(' · '),
        bgColor: pal.surface,
        borderColor: pal.surfaceBorder,
        textColor: pal.text,
        accentColor: pal.accent,
        borderRadius: 14,
        fontSize: 12,
      });
    }

    // Framed visual panel on the right
    elements.push({
      id: elId('img'),
      kind: 'image',
      x: 57.5,
      y: 10,
      w: 37.5,
      h: 80,
      zIndex: 3,
      imageUrl: draft.imageUrl || '',
      imagePrompt: draft.imagePrompt || draft.title,
      imageFit: 'cover',
      borderRadius: 20,
      borderColor: pal.surfaceBorder,
    });
  } else if (layout === 'visual_split') {
    const imgLeft = draft.imageSide === 'left' || (draft.imageSide === undefined && index % 2 === 0);
    const textX = imgLeft ? 48 : 5;
    const imgX = imgLeft ? 5 : 54.5;

    elements.push(
      {
        id: elId('img'),
        kind: 'image',
        x: imgX,
        y: 11,
        w: 40.5,
        h: 78,
        zIndex: 3,
        imageUrl: draft.imageUrl || '',
        imagePrompt: draft.imagePrompt || draft.title,
        imageFit: 'cover',
        borderRadius: 18,
        borderColor: pal.surfaceBorder,
      },
      {
        id: elId('bdg'),
        kind: 'badge',
        x: textX,
        y: 11,
        w: 24,
        h: 6.4,
        zIndex: 3,
        text: eyebrowText,
        bgColor: pal.accentSoft,
        textColor: pal.accent,
        borderColor: pal.accent,
        fontSize: 10,
        fontWeight: 'bold',
      },
      {
        id: elId('hdg'),
        kind: 'heading',
        x: textX,
        y: 20,
        w: 46.5,
        h: 17,
        zIndex: 4,
        text: draft.title,
        textColor: pal.text,
        fontSize: 25,
        fontFamily: pal.font,
        fontWeight: 'bold',
      }
    );

    if (draft.subtitle) {
      elements.push({
        id: elId('txt'),
        kind: 'text',
        x: textX,
        y: 37,
        w: 46.5,
        h: 9,
        zIndex: 4,
        text: draft.subtitle,
        textColor: pal.muted,
        fontSize: 13,
      });
    }

    elements.push({
      id: elId('bul'),
      kind: 'bullets',
      x: textX,
      y: draft.subtitle ? 47 : 39,
      w: 46.5,
      h: draft.callout ? 28 : 42,
      zIndex: 4,
      bullets: cleanBullets.length > 0 ? cleanBullets.slice(0, 4) : [draft.subtitle || draft.title],
      textColor: pal.text,
      accentColor: pal.accent,
      fontSize: 13.5,
    });

    if (draft.callout) {
      elements.push({
        id: elId('crd'),
        kind: 'card',
        x: textX,
        y: 76,
        w: 46.5,
        h: 14,
        zIndex: 4,
        label: eyebrowText,
        text: draft.callout,
        bgColor: pal.surface,
        borderColor: pal.surfaceBorder,
        textColor: pal.text,
        accentColor: pal.accent,
        borderRadius: 14,
        fontSize: 12,
      });
    }
  } else if (layout === 'hero') {
    elements.push(
      {
        id: elId('shp'),
        kind: 'shape',
        shapeType: 'circle',
        x: 74,
        y: -14,
        w: 36,
        h: 64,
        zIndex: 1,
        bgColor: pal.accent,
        opacity: 0.14,
      },
      {
        id: elId('shp'),
        kind: 'shape',
        shapeType: 'rect',
        x: 6,
        y: 16,
        w: 7,
        h: 1.2,
        zIndex: 2,
        bgColor: pal.accent,
        borderRadius: 99,
      },
      {
        id: elId('bdg'),
        kind: 'badge',
        x: 6,
        y: 21,
        w: 28,
        h: 7.2,
        zIndex: 3,
        text: eyebrowText,
        bgColor: pal.accentSoft,
        textColor: pal.accent,
        borderColor: pal.accent,
        fontSize: 11,
        fontWeight: 'bold',
      },
      {
        id: elId('hdg'),
        kind: 'heading',
        x: 6,
        y: 32,
        w: 78,
        h: 24,
        zIndex: 4,
        text: draft.title || 'Presentation Title',
        textColor: pal.text,
        fontSize: 38,
        fontFamily: pal.font,
        fontWeight: 'bold',
        align: 'left',
      },
      {
        id: elId('txt'),
        kind: 'text',
        x: 6,
        y: 58,
        w: 72,
        h: 14,
        zIndex: 4,
        text: draft.subtitle || cleanBullets[0] || '',
        textColor: pal.muted,
        fontSize: 16,
        fontFamily: pal.font,
        align: 'left',
      }
    );
    if (draft.callout || cleanBullets.length > 1) {
      elements.push({
        id: elId('crd'),
        kind: 'card',
        x: 6,
        y: 76,
        w: 60,
        h: 14,
        zIndex: 4,
        label: eyebrowText,
        text: draft.callout || cleanBullets.slice(0, 2).join(' · '),
        bgColor: pal.surface,
        borderColor: pal.surfaceBorder,
        textColor: pal.text,
        accentColor: pal.accent,
        borderRadius: 14,
        fontSize: 12,
      });
    }
  } else if (layout === 'cards') {
    const rawCards: Array<{ title: string; body: string; tag?: string }> =
      draft.cards && draft.cards.length > 0
        ? draft.cards.slice(0, 4)
        : cleanBullets.slice(0, 3).map((b, i) => {
            const [t, ...rest] = b.split(/[:–—-]\s+/);
            return {
              title: rest.length > 0 ? t : `0${i + 1}`,
              body: rest.length > 0 ? rest.join(': ') : b,
            };
          });
    const cards: Array<{ title: string; body: string; tag?: string }> =
      rawCards.length > 0 ? rawCards : [{ title: 'Key Idea', body: draft.subtitle || draft.title }];

    elements.push(
      {
        id: elId('bdg'),
        kind: 'badge',
        x: 5,
        y: 7,
        w: 22,
        h: 6.4,
        zIndex: 2,
        text: eyebrowText,
        bgColor: pal.accentSoft,
        textColor: pal.accent,
        borderColor: pal.accent,
        fontSize: 10,
        fontWeight: 'bold',
      },
      {
        id: elId('hdg'),
        kind: 'heading',
        x: 5,
        y: 15,
        w: 88,
        h: 12,
        zIndex: 3,
        text: draft.title,
        textColor: pal.text,
        fontSize: 27,
        fontFamily: pal.font,
        fontWeight: 'bold',
      }
    );
    if (draft.subtitle) {
      elements.push({
        id: elId('txt'),
        kind: 'text',
        x: 5,
        y: 27,
        w: 86,
        h: 8,
        zIndex: 3,
        text: draft.subtitle,
        textColor: pal.muted,
        fontSize: 13,
      });
    }
    const count = cards.length;
    const cols = count === 4 ? 2 : count;
    const rows = count === 4 ? 2 : 1;
    const startY = draft.subtitle ? 38 : 32;
    const availH = 90 - startY;
    const gapX = 2.6;
    const gapY = 3.5;
    const cardW = (90 - gapX * (cols - 1)) / cols;
    const cardH = (availH - gapY * (rows - 1)) / rows;

    cards.forEach((c, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      elements.push({
        id: elId('crd'),
        kind: 'card',
        x: Number((5 + col * (cardW + gapX)).toFixed(1)),
        y: Number((startY + row * (cardH + gapY)).toFixed(1)),
        w: Number(cardW.toFixed(1)),
        h: Number(cardH.toFixed(1)),
        zIndex: 4,
        label: c.title,
        text: c.body,
        value: c.tag || `0${idx + 1}`,
        bgColor: pal.surface,
        borderColor: pal.surfaceBorder,
        textColor: pal.text,
        accentColor: pal.accent,
        borderRadius: 16,
        fontSize: 13,
      });
    });
  } else if (layout === 'metrics') {
    const rawMetrics =
      draft.metrics && draft.metrics.length > 0
        ? draft.metrics.slice(0, 3)
        : [
            { value: '01', label: cleanBullets[0] || 'Core Metric', note: '' },
            { value: '02', label: cleanBullets[1] || 'Impact', note: '' },
            { value: '03', label: cleanBullets[2] || 'Outcome', note: '' },
          ];
    elements.push(
      {
        id: elId('bdg'),
        kind: 'badge',
        x: 5,
        y: 7,
        w: 22,
        h: 6.4,
        zIndex: 2,
        text: eyebrowText,
        bgColor: pal.accentSoft,
        textColor: pal.accent,
        borderColor: pal.accent,
        fontSize: 10,
        fontWeight: 'bold',
      },
      {
        id: elId('hdg'),
        kind: 'heading',
        x: 5,
        y: 15,
        w: 88,
        h: 12,
        zIndex: 3,
        text: draft.title,
        textColor: pal.text,
        fontSize: 27,
        fontFamily: pal.font,
        fontWeight: 'bold',
      }
    );

    const n = rawMetrics.length;
    const gap = 2.8;
    const cardW = (90 - gap * (n - 1)) / n;
    rawMetrics.forEach((m, idx) => {
      elements.push({
        id: elId('met'),
        kind: 'metric',
        x: Number((5 + idx * (cardW + gap)).toFixed(1)),
        y: 31,
        w: Number(cardW.toFixed(1)),
        h: 34,
        zIndex: 4,
        value: m.value,
        label: m.label,
        text: m.note || '',
        bgColor: pal.surface,
        borderColor: pal.surfaceBorder,
        textColor: pal.text,
        accentColor: pal.accent,
        borderRadius: 18,
        fontSize: 32,
      });
    });

    if (draft.callout || cleanBullets.length > 0) {
      elements.push({
        id: elId('bul'),
        kind: 'bullets',
        x: 5,
        y: 69,
        w: 90,
        h: 22,
        zIndex: 4,
        bullets: cleanBullets.length > 0 ? cleanBullets.slice(0, 3) : [draft.callout || draft.subtitle || ''],
        textColor: pal.text,
        accentColor: pal.accent,
        fontSize: 13,
      });
    }
  } else if (layout === 'timeline') {
    const rawSteps =
      draft.steps && draft.steps.length > 0
        ? draft.steps.slice(0, 4)
        : cleanBullets.slice(0, 4).map((b, i) => ({
            step: `0${i + 1}`,
            title: `Phase ${i + 1}`,
            body: b,
          }));
    elements.push(
      {
        id: elId('bdg'),
        kind: 'badge',
        x: 5,
        y: 7,
        w: 22,
        h: 6.4,
        zIndex: 2,
        text: eyebrowText,
        bgColor: pal.accentSoft,
        textColor: pal.accent,
        borderColor: pal.accent,
        fontSize: 10,
        fontWeight: 'bold',
      },
      {
        id: elId('hdg'),
        kind: 'heading',
        x: 5,
        y: 15,
        w: 88,
        h: 12,
        zIndex: 3,
        text: draft.title,
        textColor: pal.text,
        fontSize: 27,
        fontFamily: pal.font,
        fontWeight: 'bold',
      },
      {
        id: elId('shp'),
        kind: 'shape',
        shapeType: 'line',
        x: 7,
        y: 35,
        w: 86,
        h: 1,
        zIndex: 2,
        bgColor: pal.accent,
        opacity: 0.45,
      }
    );

    const n = Math.max(1, rawSteps.length);
    const gap = 2.4;
    const stepW = (90 - gap * (n - 1)) / n;
    rawSteps.forEach((st, idx) => {
      elements.push({
        id: elId('crd'),
        kind: 'card',
        x: Number((5 + idx * (stepW + gap)).toFixed(1)),
        y: 41,
        w: Number(stepW.toFixed(1)),
        h: 48,
        zIndex: 4,
        value: st.step || `0${idx + 1}`,
        label: st.title,
        text: st.body,
        bgColor: pal.surface,
        borderColor: pal.surfaceBorder,
        textColor: pal.text,
        accentColor: pal.accent,
        borderRadius: 16,
        fontSize: 13,
      });
    });
  } else if (layout === 'comparison') {
    const cols =
      draft.columns && draft.columns.length >= 2
        ? draft.columns.slice(0, 2)
        : [
            { title: 'Column A', points: cleanBullets.slice(0, Math.ceil(cleanBullets.length / 2)) },
            { title: 'Column B', points: cleanBullets.slice(Math.ceil(cleanBullets.length / 2)) },
          ];
    elements.push(
      {
        id: elId('bdg'),
        kind: 'badge',
        x: 5,
        y: 7,
        w: 22,
        h: 6.4,
        zIndex: 2,
        text: eyebrowText,
        bgColor: pal.accentSoft,
        textColor: pal.accent,
        borderColor: pal.accent,
        fontSize: 10,
        fontWeight: 'bold',
      },
      {
        id: elId('hdg'),
        kind: 'heading',
        x: 5,
        y: 15,
        w: 88,
        h: 12,
        zIndex: 3,
        text: draft.title,
        textColor: pal.text,
        fontSize: 27,
        fontFamily: pal.font,
        fontWeight: 'bold',
      }
    );

    cols.forEach((col, idx) => {
      const x = idx === 0 ? 5 : 51.5;
      elements.push(
        {
          id: elId('crd'),
          kind: 'card',
          x,
          y: 31,
          w: 43.5,
          h: 59,
          zIndex: 2,
          value: idx === 0 ? 'A' : 'B',
          label: col.title,
          text: '',
          bgColor: pal.surface,
          borderColor: idx === 1 ? pal.accent : pal.surfaceBorder,
          textColor: pal.text,
          accentColor: pal.accent,
          borderRadius: 18,
          fontSize: 14,
        },
        {
          id: elId('bul'),
          kind: 'bullets',
          x: x + 3,
          y: 47,
          w: 37.5,
          h: 39,
          zIndex: 4,
          bullets: col.points.length > 0 ? col.points.slice(0, 5) : ['—'],
          textColor: pal.text,
          accentColor: pal.accent,
          fontSize: 13,
        }
      );
    });
  } else if (layout === 'split') {
    elements.push(
      {
        id: elId('bdg'),
        kind: 'badge',
        x: 5,
        y: 8,
        w: 22,
        h: 6.4,
        zIndex: 2,
        text: eyebrowText,
        bgColor: pal.accentSoft,
        textColor: pal.accent,
        borderColor: pal.accent,
        fontSize: 10,
        fontWeight: 'bold',
      },
      {
        id: elId('hdg'),
        kind: 'heading',
        x: 5,
        y: 17,
        w: 50,
        h: 16,
        zIndex: 3,
        text: draft.title,
        textColor: pal.text,
        fontSize: 26,
        fontFamily: pal.font,
        fontWeight: 'bold',
      },
      {
        id: elId('bul'),
        kind: 'bullets',
        x: 5,
        y: 36,
        w: 49,
        h: 54,
        zIndex: 4,
        bullets: cleanBullets.length > 0 ? cleanBullets : [draft.subtitle || draft.title],
        textColor: pal.text,
        accentColor: pal.accent,
        fontSize: 14,
      }
    );

    if (draft.progressItems && draft.progressItems.length > 0) {
      draft.progressItems.slice(0, 3).forEach((pi, idx) => {
        elements.push({
          id: elId('prg'),
          kind: 'progress',
          x: 58,
          y: 22 + idx * 22,
          w: 37,
          h: 16,
          zIndex: 4,
          label: pi.label,
          value: String(Math.max(5, Math.min(100, Math.round(pi.value)))),
          bgColor: pal.surface,
          borderColor: pal.surfaceBorder,
          textColor: pal.text,
          accentColor: pal.accent,
          borderRadius: 14,
          fontSize: 13,
        });
      });
    } else if (draft.imageUrl || draft.imagePrompt) {
      elements.push({
        id: elId('img'),
        kind: 'image',
        x: 57,
        y: 13,
        w: 38,
        h: 74,
        zIndex: 3,
        imageUrl: draft.imageUrl || '',
        imagePrompt: draft.imagePrompt || draft.title,
        imageFit: 'cover',
        borderRadius: 18,
      });
    } else {
      elements.push({
        id: elId('crd'),
        kind: 'card',
        x: 58,
        y: 14,
        w: 37,
        h: 74,
        zIndex: 3,
        value: draft.metrics?.[0]?.value || eyebrowText,
        label: draft.cards?.[0]?.title || draft.subtitle || 'Key Insight',
        text: draft.cards?.[0]?.body || draft.callout || cleanBullets[0] || '',
        bgColor: pal.surface,
        borderColor: pal.accent,
        textColor: pal.text,
        accentColor: pal.accent,
        borderRadius: 20,
        fontSize: 14,
      });
    }
  } else {
    // 'content' layout: crisp top accent, headline, subtitle, structured bullets + optional callout/image
    elements.push(
      {
        id: elId('shp'),
        kind: 'shape',
        shapeType: 'rect',
        x: 5,
        y: 7,
        w: 6,
        h: 1.1,
        zIndex: 2,
        bgColor: pal.accent,
        borderRadius: 99,
      },
      {
        id: elId('hdg'),
        kind: 'heading',
        x: 5,
        y: 11,
        w: 88,
        h: 13,
        zIndex: 3,
        text: draft.title,
        textColor: pal.text,
        fontSize: 28,
        fontFamily: pal.font,
        fontWeight: 'bold',
      }
    );
    if (draft.subtitle) {
      elements.push({
        id: elId('txt'),
        kind: 'text',
        x: 5,
        y: 24,
        w: 88,
        h: 8,
        zIndex: 3,
        text: draft.subtitle,
        textColor: pal.muted,
        fontSize: 14,
      });
    }
    const hasSide = Boolean(draft.callout || draft.imageUrl || draft.imagePrompt);
    elements.push({
      id: elId('bul'),
      kind: 'bullets',
      x: 5,
      y: draft.subtitle ? 34 : 28,
      w: hasSide ? 55 : 88,
      h: 56,
      zIndex: 4,
      bullets: cleanBullets.length > 0 ? cleanBullets : [draft.subtitle || draft.title],
      textColor: pal.text,
      accentColor: pal.accent,
      fontSize: 15,
    });
    if (draft.imageUrl || draft.imagePrompt) {
      elements.push({
        id: elId('img'),
        kind: 'image',
        x: 63,
        y: draft.subtitle ? 34 : 28,
        w: 32,
        h: 54,
        zIndex: 4,
        imageUrl: draft.imageUrl || '',
        imagePrompt: draft.imagePrompt || draft.title,
        imageFit: 'cover',
        borderRadius: 16,
      });
    } else if (draft.callout) {
      elements.push({
        id: elId('crd'),
        kind: 'card',
        x: 64,
        y: draft.subtitle ? 34 : 28,
        w: 31,
        h: 52,
        zIndex: 4,
        value: '★',
        label: eyebrowText,
        text: draft.callout,
        bgColor: pal.surface,
        borderColor: pal.surfaceBorder,
        textColor: pal.text,
        accentColor: pal.accent,
        borderRadius: 18,
        fontSize: 13,
      });
    }
  }

  return {
    id: `sl_${index + 1}_${crypto.randomUUID().slice(0, 5)}`,
    title: draft.title || `Slide ${index + 1}`,
    subtitle: draft.subtitle || '',
    bullets: cleanBullets,
    theme: normTheme,
    layout,
    eyebrow: eyebrowText,
    notes: draft.notes || '',
    customDesign,
    imagePrompt: draft.imagePrompt,
    elements,
  };
}

export function ensureSlideElements(slide: SlideData, index = 0): SlideData {
  if (slide.elements && slide.elements.length > 0) {
    return {
      ...slide,
      theme: normalizeSlideTheme(slide.theme),
    };
  }
  const compiled = compileDraftToSlide(
    {
      layout: slide.layout || (index === 0 ? 'hero' : 'content'),
      eyebrow: slide.eyebrow,
      title: slide.title,
      subtitle: slide.subtitle,
      bullets: slide.bullets,
      notes: slide.notes,
      imagePrompt: slide.imagePrompt,
    },
    slide.theme,
    index,
    slide.customDesign
  );
  return {
    ...compiled,
    id: slide.id,
  };
}

export function applyThemeToSlide(slide: SlideData, nextTheme: SlideThemeId): SlideData {
  const normTheme = normalizeSlideTheme(nextTheme);
  const pal = SLIDE_PALETTES[normTheme];
  const base = ensureSlideElements(slide);
  const nextElements = (base.elements || []).map((el) => {
    if (el.kind === 'heading') {
      return { ...el, textColor: pal.text, fontFamily: el.fontFamily === 'mono' ? 'mono' : pal.font };
    }
    if (el.kind === 'text') {
      return { ...el, textColor: pal.muted };
    }
    if (el.kind === 'bullets') {
      return { ...el, textColor: pal.text, accentColor: pal.accent };
    }
    if (el.kind === 'badge') {
      return { ...el, bgColor: pal.accentSoft, textColor: pal.accent, borderColor: pal.accent };
    }
    if (el.kind === 'card' || el.kind === 'metric' || el.kind === 'progress') {
      return {
        ...el,
        bgColor: pal.surface,
        borderColor: pal.surfaceBorder,
        textColor: pal.text,
        accentColor: pal.accent,
      };
    }
    if (el.kind === 'shape') {
      return { ...el, bgColor: pal.accent };
    }
    return el;
  });

  return {
    ...base,
    theme: normTheme,
    bgColor: undefined,
    accentColor: undefined,
    customDesign: undefined,
    elements: nextElements,
  };
}

/* ==========================================================================
   3. Word Publication Themes & Block/HTML Converters
   ========================================================================== */

export interface WordPalette {
  id: WordThemeId;
  name: string;
  nameVi: string;
  accent: string;
  tint: string;
  headingColor: string;
  paperBg: string;
  font: 'sans' | 'serif' | 'mono';
}

export const WORD_PALETTES: Record<WordThemeId, WordPalette> = {
  editorial: {
    id: 'editorial',
    name: 'Editorial',
    nameVi: 'Biên tập',
    accent: '#C44D34',
    tint: '#FBF3F0',
    headingColor: '#191614',
    paperBg: '#FFFEFC',
    font: 'serif',
  },
  executive: {
    id: 'executive',
    name: 'Executive',
    nameVi: 'Doanh nghiệp',
    accent: '#2359B8',
    tint: '#EFF5FF',
    headingColor: '#0F1B33',
    paperBg: '#FFFFFF',
    font: 'sans',
  },
  academic: {
    id: 'academic',
    name: 'Academic',
    nameVi: 'Học thuật',
    accent: '#1E293B',
    tint: '#F1F5F9',
    headingColor: '#0F172A',
    paperBg: '#FFFFFF',
    font: 'serif',
  },
  botanical: {
    id: 'botanical',
    name: 'Botanical',
    nameVi: 'Thảo mộc',
    accent: '#1F7A4C',
    tint: '#EEF8F2',
    headingColor: '#12291D',
    paperBg: '#FCFEFD',
    font: 'sans',
  },
  minimal: {
    id: 'minimal',
    name: 'Minimal Mono',
    nameVi: 'Tối giản',
    accent: '#111318',
    tint: '#F4F5F7',
    headingColor: '#111318',
    paperBg: '#FFFFFF',
    font: 'sans',
  },
};

export const WORD_THEME_LIST = Object.values(WORD_PALETTES);

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function wordBlocksToHtml(word: WordDocData): string {
  const parts: string[] = [];
  if (word.docTitle) parts.push(`<h1>${escapeHtml(word.docTitle)}</h1>`);
  if (word.docSubtitle) parts.push(`<p><em>${escapeHtml(word.docSubtitle)}</em></p>`);

  for (const b of word.blocks || []) {
    if (b.kind === 'h1') parts.push(`<h1>${escapeHtml(b.text || '')}</h1>`);
    else if (b.kind === 'h2') parts.push(`<h2>${escapeHtml(b.text || '')}</h2>`);
    else if (b.kind === 'paragraph') parts.push(`<p>${escapeHtml(b.text || '')}</p>`);
    else if (b.kind === 'callout') {
      parts.push(
        `<blockquote><strong>${escapeHtml(b.label || 'Note')}:</strong> ${escapeHtml(b.text || '')}</blockquote>`
      );
    } else if (b.kind === 'quote') {
      parts.push(
        `<blockquote>“${escapeHtml(b.text || '')}”${b.label ? ` — ${escapeHtml(b.label)}` : ''}</blockquote>`
      );
    } else if (b.kind === 'bullets') {
      parts.push(`<ul>${(b.items || []).map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`);
    } else if (b.kind === 'numbered') {
      parts.push(`<ol>${(b.items || []).map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ol>`);
    } else if (b.kind === 'table' && b.rows?.length) {
      const rowsHtml = b.rows
        .map(
          (r, ri) =>
            `<tr>${r
              .map((cell) => (ri === 0 ? `<th>${escapeHtml(cell)}</th>` : `<td>${escapeHtml(cell)}</td>`))
              .join('')}</tr>`
        )
        .join('');
      parts.push(`<table>${rowsHtml}</table>`);
    } else if (b.kind === 'divider') {
      parts.push('<hr />');
    }
  }
  return parts.join('') || '<p></p>';
}

export function ensureWordBlocks(word: WordDocData | undefined, fallbackTitle: string): WordDocData {
  if (word?.blocks && word.blocks.length > 0) {
    return {
      ...word,
      theme: word.theme || 'executive',
      fontFamily: word.fontFamily || WORD_PALETTES[word.theme || 'executive'].font,
      pageWidth: word.pageWidth || 'standard',
    };
  }

  const parser = new DOMParser();
  const parsed = parser.parseFromString(word?.html || '<p></p>', 'text/html');
  const blocks: WordBlock[] = [];
  let docTitle = word?.docTitle || fallbackTitle;
  let capturedFirstH1 = false;

  for (const node of Array.from(parsed.body.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent?.trim();
      if (txt) blocks.push({ id: elId('wb'), kind: 'paragraph', text: txt });
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const text = el.textContent?.trim() || '';

    if (tag === 'h1') {
      if (!capturedFirstH1 && text) {
        docTitle = text;
        capturedFirstH1 = true;
      } else if (text) {
        blocks.push({ id: elId('wb'), kind: 'h1', text });
      }
    } else if (tag === 'h2' || tag === 'h3') {
      if (text) blocks.push({ id: elId('wb'), kind: 'h2', text });
    } else if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.querySelectorAll('li'))
        .map((li) => li.textContent?.trim() || '')
        .filter(Boolean);
      if (items.length > 0) {
        blocks.push({ id: elId('wb'), kind: tag === 'ul' ? 'bullets' : 'numbered', items });
      }
    } else if (tag === 'table') {
      const rows = Array.from(el.querySelectorAll('tr'))
        .map((tr) => Array.from(tr.querySelectorAll('th,td')).map((c) => c.textContent?.trim() || ''))
        .filter((r) => r.length > 0);
      if (rows.length > 0) {
        blocks.push({ id: elId('wb'), kind: 'table', rows });
      }
    } else if (tag === 'blockquote') {
      if (text) blocks.push({ id: elId('wb'), kind: 'quote', text });
    } else if (tag === 'hr') {
      blocks.push({ id: elId('wb'), kind: 'divider' });
    } else if (text) {
      blocks.push({ id: elId('wb'), kind: 'paragraph', text });
    }
  }

  if (blocks.length === 0) {
    blocks.push({ id: elId('wb'), kind: 'paragraph', text: '' });
  }

  const next: WordDocData = {
    html: word?.html || '',
    theme: word?.theme || 'executive',
    accentColor: word?.accentColor,
    fontFamily: word?.fontFamily || 'sans',
    pageWidth: word?.pageWidth || 'standard',
    categoryBadge: word?.categoryBadge || 'DOCUMENT',
    docTitle,
    docSubtitle: word?.docSubtitle || '',
    authorLine: word?.authorLine || 'KK Studio',
    blocks,
  };
  return { ...next, html: word?.html || wordBlocksToHtml(next) };
}

/* ==========================================================================
   4. Excel Dashboard Themes & Tab Normalizer
   ========================================================================== */

export interface SheetPalette {
  id: SheetThemeId;
  name: string;
  nameVi: string;
  headerBg: string;
  headerText: string;
  accent: string;
  tintBg: string;
  totalBg: string;
}

export const SHEET_PALETTES: Record<SheetThemeId, SheetPalette> = {
  emerald: {
    id: 'emerald',
    name: 'Emerald Finance',
    nameVi: 'Xanh Tài chính',
    headerBg: '#16653E',
    headerText: '#FFFFFF',
    accent: '#1F8A55',
    tintBg: 'rgba(31,138,85,0.08)',
    totalBg: 'rgba(31,138,85,0.16)',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt Analytics',
    nameVi: 'Xanh Phân tích',
    headerBg: '#1E4C9A',
    headerText: '#FFFFFF',
    accent: '#3B82F6',
    tintBg: 'rgba(59,130,246,0.08)',
    totalBg: 'rgba(59,130,246,0.16)',
  },
  slate: {
    id: 'slate',
    name: 'Executive Slate',
    nameVi: 'Xám Chuyên nghiệp',
    headerBg: '#1E293B',
    headerText: '#FFFFFF',
    accent: '#475569',
    tintBg: 'rgba(100,116,139,0.09)',
    totalBg: 'rgba(100,116,139,0.18)',
  },
  amber: {
    id: 'amber',
    name: 'Warm Amber',
    nameVi: 'Hổ phách Ấm',
    headerBg: '#9A4E16',
    headerText: '#FFFFFF',
    accent: '#D97706',
    tintBg: 'rgba(217,119,6,0.08)',
    totalBg: 'rgba(217,119,6,0.16)',
  },
  rose: {
    id: 'rose',
    name: 'Crimson Editorial',
    nameVi: 'Đỏ Trầm',
    headerBg: '#992A3D',
    headerText: '#FFFFFF',
    accent: '#E11D48',
    tintBg: 'rgba(225,29,72,0.08)',
    totalBg: 'rgba(225,29,72,0.16)',
  },
};

export const SHEET_THEME_LIST = Object.values(SHEET_PALETTES);

export function buildDefaultRowStyles(rows: string[][], totalRowIdx?: number): Record<string, CellStyle> {
  const styles: Record<string, CellStyle> = {};
  const cols = Math.max(1, ...rows.map((r) => r.length));
  for (let c = 0; c < cols; c++) {
    styles[`0:${c}`] = { bold: true };
  }
  const detectedTotal =
    typeof totalRowIdx === 'number'
      ? totalRowIdx
      : rows.findIndex(
          (r, idx) =>
            idx > 0 && /^(total|tổng|tong|sum|grand total|trung bình|average)/i.test((r[0] || '').trim())
        );
  if (detectedTotal > 0) {
    for (let c = 0; c < cols; c++) {
      styles[`${detectedTotal}:${c}`] = { bold: true };
    }
  }
  return styles;
}

export function ensureSheetTabs(sheet: SheetData | undefined): {
  tabs: SheetTab[];
  activeTab: SheetTab;
  theme: SheetThemeId;
} {
  const theme: SheetThemeId = sheet?.theme && sheet.theme in SHEET_PALETTES ? sheet.theme : 'emerald';
  if (sheet?.tabs && sheet.tabs.length > 0) {
    const activeTab = sheet.tabs.find((t) => t.id === sheet.activeTabId) || sheet.tabs[0];
    return { tabs: sheet.tabs, activeTab, theme };
  }
  const rows = sheet?.rows && sheet.rows.length > 0 ? sheet.rows : [['', '', ''], ['', '', '']];
  const singleTab: SheetTab = {
    id: 'tab_main',
    name: sheet?.sheetName || 'Sheet1',
    rows,
    styles: sheet?.styles || buildDefaultRowStyles(rows),
    kpis: sheet?.kpis || [],
    chartTitle: sheet?.chartTitle,
    chartLabelCol: sheet?.chartLabelCol,
    chartValueCol: sheet?.chartValueCol,
  };
  return { tabs: [singleTab], activeTab: singleTab, theme };
}
