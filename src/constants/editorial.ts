import {
  AspectRatio,
  CoverPalette,
  FontOption,
  Magazine,
  MagazinePage,
  PaperStyle,
  PresetLayout,
} from '../types/magazine';

export const ASPECT_RATIO_DIMENSIONS: Record<
  AspectRatio,
  { width: number; height: number; label: string; desc: string }
> = {
  '3:4': { width: 900, height: 1200, label: '3:4', desc: '小红书 / 杂志' },
  '9:16': { width: 675, height: 1200, label: '9:16', desc: '抖音竖屏' },
  '4:5': { width: 960, height: 1200, label: '4:5', desc: '画册 / Ins' },
  '2:3': { width: 800, height: 1200, label: '2:3', desc: '35mm 胶片' },
  '1:1': { width: 1080, height: 1080, label: '1:1', desc: '方形图文' },
  A4: { width: 848, height: 1200, label: 'A4', desc: '印刷期刊' },
};

/** 3 core editorial paper themes: Default White+Black, Black+White, Cream+Black */
export const PAPER_STYLES: Record<
  PaperStyle,
  { name: string; bg: string; ink: string; subtle: string; grain: number }
> = {
  'gallery-white': {
    name: '白底黑字',
    bg: '#FFFFFF',
    ink: '#111113',
    subtle: '#6E6E73',
    grain: 0.22,
  },
  obsidian: {
    name: '黑底白字',
    bg: '#111113',
    ink: '#FFFFFF',
    subtle: '#A1A1AA',
    grain: 0.28,
  },
  'editorial-cream': {
    name: '米黄黑字',
    bg: '#F5EFE2',
    ink: '#1D1D1F',
    subtle: '#6E6A63',
    grain: 0.36,
  },
  'matte-ivory': {
    name: '暖白纸',
    bg: '#FAF8F5',
    ink: '#1D1D1F',
    subtle: '#6E6E73',
    grain: 0.28,
  },
  'fine-art-cool': {
    name: '浅灰纸',
    bg: '#F2F4F7',
    ink: '#181A1F',
    subtle: '#64748B',
    grain: 0.25,
  },
};

export const CORE_BODY_THEMES: { id: PaperStyle; name: string; bg: string; ink: string }[] = [
  { id: 'gallery-white', name: '白底黑字', bg: '#FFFFFF', ink: '#111113' },
  { id: 'obsidian', name: '黑底白字', bg: '#111113', ink: '#FFFFFF' },
  { id: 'editorial-cream', name: '米黄黑字', bg: '#F5EFE2', ink: '#1D1D1F' },
];

export const FONT_OPTIONS: FontOption[] = [
  // Curated Open-Source Indie Chinese Handwriting & Literary Fonts
  {
    id: 'lxgw-wenkai',
    name: '霞鹜文楷',
    label: '霞鹜文楷 · 文艺手写',
    family: '"LXGW WenKai Screen", "Klee One", "Kaiti SC", serif',
    category: 'handwriting',
    sample: '光影落在纸页之间',
  },
  {
    id: 'yozai',
    name: '悠哉字体',
    label: '悠哉手写 · 清瘦诗意',
    family: '"Yozai", "LXGW WenKai Screen", cursive',
    category: 'handwriting',
    sample: '那天的海风很温柔',
  },
  {
    id: 'jason-1',
    name: '清松手写 1',
    label: '清松手写 · 温润日记',
    family: '"JasonHandwriting1", "LXGW WenKai Screen", cursive',
    category: 'handwriting',
    sample: '午后三点的光线',
  },
  {
    id: 'jason-2',
    name: '清松手写 2',
    label: '清松手写 · 随性手记',
    family: '"JasonHandwriting2", "LXGW WenKai Screen", cursive',
    category: 'handwriting',
    sample: '把安静折叠进胶片',
  },
  {
    id: 'jason-3',
    name: '清松手写 3',
    label: '清松手写 · 纤细钢笔',
    family: '"JasonHandwriting3", "LXGW WenKai Screen", cursive',
    category: 'handwriting',
    sample: '时间在这里慢下来',
  },
  {
    id: 'shoushuti',
    name: '手书体',
    label: '原创手书 · 画册艺术',
    family: '"ShouShuti", "LXGW WenKai Screen", cursive',
    category: 'handwriting',
    sample: '山海与微风',
  },
  {
    id: 'klee-one',
    name: 'Klee One',
    label: 'Klee 日系硬笔',
    family: '"Klee One", "LXGW WenKai Screen", serif',
    category: 'handwriting',
    sample: '静谧的秋日午后',
  },
  {
    id: 'caveat',
    name: 'Caveat',
    label: 'Caveat 英文手写',
    family: '"Caveat", "Yozai", cursive',
    category: 'handwriting',
    sample: 'shot on 35mm film',
  },
  // Formal Editorial Serif & Display
  {
    id: 'noto-serif-sc',
    name: '思源宋体',
    label: '思源宋体',
    family: '"Noto Serif SC", "Songti SC", "SimSun", serif',
    category: 'serif',
    sample: '光影与形式',
  },
  {
    id: 'times-new-roman',
    name: 'Times New Roman',
    label: 'Times New Roman',
    family: '"Times New Roman", "Cormorant Garamond", Georgia, serif',
    category: 'serif',
    sample: 'Quiet Light',
  },
  {
    id: 'playfair',
    name: 'Playfair Display',
    label: 'Playfair Display',
    family: '"Playfair Display", "Noto Serif SC", Georgia, serif',
    category: 'display',
    sample: 'FOLIO',
  },
  {
    id: 'bodoni',
    name: 'Bodoni Moda',
    label: 'Bodoni Moda',
    family: '"Bodoni Moda", "Playfair Display", serif',
    category: 'display',
    sample: 'ATELIER',
  },
  {
    id: 'cormorant',
    name: 'Cormorant Garamond',
    label: 'Cormorant',
    family: '"Cormorant Garamond", "Noto Serif SC", serif',
    category: 'serif',
    sample: 'Autumn',
  },
  // Clean Modern Sans
  {
    id: 'inter-sf',
    name: 'SF Pro / Inter',
    label: '现代无衬线',
    family: '-apple-system, BlinkMacSystemFont, "Inter", "Noto Sans SC", sans-serif',
    category: 'sans',
    sample: 'MINIMAL',
  },
  {
    id: 'noto-sans-sc',
    name: '思源黑体',
    label: '思源黑体',
    family: '"Noto Sans SC", -apple-system, BlinkMacSystemFont, sans-serif',
    category: 'sans',
    sample: '影像记录',
  },
];

export function fontFamilyById(id: string): string {
  return FONT_OPTIONS.find((f) => f.id === id)?.family || FONT_OPTIONS[0].family;
}

export const COVER_PALETTES: CoverPalette[] = [
  { id: 'klein', name: '克莱因蓝 × 白', bg: '#002FA7', fg: '#FFFFFF', accent: '#FFB800' },
  { id: 'vermilion', name: '爱马仕橙 × 白', bg: '#E85D2A', fg: '#FFFFFF', accent: '#111113' },
  { id: 'forest', name: '深森绿 × 米白', bg: '#183A2C', fg: '#F5EFE2', accent: '#E07A5F' },
  { id: 'burgundy', name: '酒红 × 浅粉', bg: '#5C1624', fg: '#FCE8EB', accent: '#E5B299' },
  { id: 'obsidian', name: '纯黑 × 青柠', bg: '#111113', fg: '#D4FF3F', accent: '#FFFFFF' },
  { id: 'white-blue', name: '纯白 × 钴蓝', bg: '#FFFFFF', fg: '#002FA7', accent: '#E85D2A' },
  { id: 'mustard', name: '芥末黄 × 黑', bg: '#E3B23C', fg: '#111113', accent: '#FFFFFF' },
  { id: 'slate', name: '岩灰 × 朱红', bg: '#2B303A', fg: '#FF4B3E', accent: '#FFFFFF' },
];

export function uid(prefix = 'el'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/** Strictly 1 formal showcase photo + 1 description text per page */
export const PRESET_LAYOUTS: PresetLayout[] = [
  {
    id: 'gallery-center',
    name: '画廊居中',
    englishName: 'Gallery',
    description: '居中大图 + 下方文字',
    createElements: (_bg, ink) => [
      {
        id: uid('photo'),
        type: 'photo',
        x: 11,
        y: 10,
        w: 78,
        h: 64,
        rotation: 0,
        zIndex: 1,
        opacity: 1,
        src: '',
        fit: 'cover',
        frame: 'none',
        borderRadius: 0,
        filter: 'none',
      },
      {
        id: uid('text'),
        type: 'text',
        x: 14,
        y: 79,
        w: 72,
        h: 13,
        rotation: 0,
        zIndex: 2,
        opacity: 0.9,
        content: '清晨五点半，光线落在了山谷与屋檐之间。',
        fontFamily: FONT_OPTIONS[0].family,
        fontSize: 22,
        fontWeight: 400,
        fontStyle: 'normal',
        color: ink,
        backgroundColor: 'transparent',
        textAlign: 'center',
        lineHeight: 1.75,
        letterSpacing: 0.05,
        writingMode: 'horizontal',
      },
    ],
  },
  {
    id: 'split-left',
    name: '左图右文',
    englishName: 'Split L',
    description: '左侧竖图 + 右侧文字',
    createElements: (_bg, ink) => [
      {
        id: uid('photo'),
        type: 'photo',
        x: 8,
        y: 10,
        w: 58,
        h: 80,
        rotation: 0,
        zIndex: 1,
        opacity: 1,
        src: '',
        fit: 'cover',
        frame: 'none',
        borderRadius: 0,
        filter: 'none',
      },
      {
        id: uid('text'),
        type: 'text',
        x: 71,
        y: 18,
        w: 22,
        h: 64,
        rotation: 0,
        zIndex: 2,
        opacity: 0.9,
        content: '午后的影子锋利而克制，建筑的线条在光线里慢慢移动。',
        fontFamily: FONT_OPTIONS[0].family,
        fontSize: 21,
        fontWeight: 400,
        fontStyle: 'normal',
        color: ink,
        backgroundColor: 'transparent',
        textAlign: 'left',
        lineHeight: 1.9,
        letterSpacing: 0.06,
        writingMode: 'horizontal',
      },
    ],
  },
  {
    id: 'split-right',
    name: '左文右图',
    englishName: 'Split R',
    description: '左侧文字 + 右侧竖图',
    createElements: (_bg, ink) => [
      {
        id: uid('text'),
        type: 'text',
        x: 7,
        y: 18,
        w: 22,
        h: 64,
        rotation: 0,
        zIndex: 2,
        opacity: 0.9,
        content: '光影是纸张上最安静的语言，风与温度都被留了下来。',
        fontFamily: FONT_OPTIONS[0].family,
        fontSize: 21,
        fontWeight: 400,
        fontStyle: 'normal',
        color: ink,
        backgroundColor: 'transparent',
        textAlign: 'left',
        lineHeight: 1.9,
        letterSpacing: 0.06,
        writingMode: 'horizontal',
      },
      {
        id: uid('photo'),
        type: 'photo',
        x: 34,
        y: 10,
        w: 58,
        h: 80,
        rotation: 0,
        zIndex: 1,
        opacity: 1,
        src: '',
        fit: 'cover',
        frame: 'none',
        borderRadius: 0,
        filter: 'none',
      },
    ],
  },
  {
    id: 'top-text',
    name: '上文下图',
    englishName: 'Top Text',
    description: '上方留白文字 + 下方大片',
    createElements: (_bg, ink) => [
      {
        id: uid('text'),
        type: 'text',
        x: 12,
        y: 10,
        w: 76,
        h: 14,
        rotation: 0,
        zIndex: 2,
        opacity: 0.9,
        content: '那天的海风与薄雾，恰好落在胶片的颗粒里。',
        fontFamily: FONT_OPTIONS[0].family,
        fontSize: 23,
        fontWeight: 400,
        fontStyle: 'normal',
        color: ink,
        backgroundColor: 'transparent',
        textAlign: 'left',
        lineHeight: 1.75,
        letterSpacing: 0.05,
        writingMode: 'horizontal',
      },
      {
        id: uid('photo'),
        type: 'photo',
        x: 10,
        y: 28,
        w: 80,
        h: 62,
        rotation: 0,
        zIndex: 1,
        opacity: 1,
        src: '',
        fit: 'cover',
        frame: 'none',
        borderRadius: 0,
        filter: 'none',
      },
    ],
  },
  {
    id: 'full-bleed',
    name: '全屏大片',
    englishName: 'Full',
    description: '满屏照片 + 底部配文',
    createElements: () => [
      {
        id: uid('photo'),
        type: 'photo',
        x: 0,
        y: 0,
        w: 100,
        h: 100,
        rotation: 0,
        zIndex: 1,
        opacity: 1,
        src: '',
        fit: 'cover',
        frame: 'none',
        borderRadius: 0,
        filter: 'none',
      },
      {
        id: uid('text'),
        type: 'text',
        x: 8,
        y: 82,
        w: 84,
        h: 11,
        rotation: 0,
        zIndex: 2,
        opacity: 0.95,
        content: '光线穿过街角的瞬间。',
        fontFamily: FONT_OPTIONS[0].family,
        fontSize: 26,
        fontWeight: 500,
        fontStyle: 'normal',
        color: '#FFFFFF',
        backgroundColor: 'transparent',
        textAlign: 'left',
        lineHeight: 1.5,
        letterSpacing: 0.06,
        writingMode: 'horizontal',
      },
    ],
  },
  {
    id: 'polaroid-note',
    name: '拍立得留白',
    englishName: 'Frame',
    description: '居中拍立得 + 手写感配文',
    createElements: (_bg, ink) => [
      {
        id: uid('photo'),
        type: 'photo',
        x: 16,
        y: 12,
        w: 68,
        h: 58,
        rotation: 0,
        zIndex: 1,
        opacity: 1,
        src: '',
        fit: 'cover',
        frame: 'polaroid',
        borderRadius: 0,
        filter: 'none',
      },
      {
        id: uid('text'),
        type: 'text',
        x: 16,
        y: 76,
        w: 68,
        h: 12,
        rotation: 0,
        zIndex: 2,
        opacity: 0.88,
        content: '把这一刻的安静折叠进纸页里。',
        fontFamily: fontFamilyById('yozai'),
        fontSize: 30,
        fontWeight: 400,
        fontStyle: 'normal',
        color: ink,
        backgroundColor: 'transparent',
        textAlign: 'center',
        lineHeight: 1.5,
        letterSpacing: 0.04,
        writingMode: 'horizontal',
      },
    ],
  },
];

export function createCoverPage(
  title: string,
  subtitle: string,
  _issue: string,
  palette: CoverPalette = COVER_PALETTES[0],
  fontFamily: string = fontFamilyById('bodoni')
): MagazinePage {
  const elements: MagazinePage['elements'] = [
    {
      id: uid('text'),
      type: 'text',
      x: 7,
      y: 28,
      w: 86,
      h: 36,
      rotation: 0,
      zIndex: 1,
      opacity: 1,
      content: title,
      fontFamily,
      fontSize: 136,
      fontWeight: 800,
      fontStyle: 'normal',
      color: palette.fg,
      backgroundColor: 'transparent',
      textAlign: 'center',
      lineHeight: 0.96,
      letterSpacing: -0.02,
      writingMode: 'horizontal',
    },
  ];

  if (subtitle.trim()) {
    elements.push({
      id: uid('text'),
      type: 'text',
      x: 12,
      y: 68,
      w: 76,
      h: 8,
      rotation: 0,
      zIndex: 2,
      opacity: 0.92,
      content: subtitle,
      fontFamily: FONT_OPTIONS[0].family,
      fontSize: 28,
      fontWeight: 400,
      fontStyle: 'normal',
      color: palette.accent,
      backgroundColor: 'transparent',
      textAlign: 'center',
      lineHeight: 1.5,
      letterSpacing: 0.12,
      writingMode: 'horizontal',
    });
  }

  return {
    id: uid('page'),
    kind: 'cover',
    backgroundColor: palette.bg,
    paperTexture: true,
    paperGrainIntensity: 0.35,
    pageNumberVisible: false,
    elements,
  };
}

/** Matching solid-color Back Cover (always shares the exact color of the Front Cover) */
export function createBackCoverPage(backgroundColor: string): MagazinePage {
  return {
    id: uid('page'),
    kind: 'back-cover',
    backgroundColor,
    paperTexture: true,
    paperGrainIntensity: 0.35,
    pageNumberVisible: false,
    elements: [],
  };
}

export function createBlankBodyPage(paperStyle: PaperStyle = 'gallery-white'): MagazinePage {
  const style = PAPER_STYLES[paperStyle];
  return {
    id: uid('page'),
    kind: 'body',
    backgroundColor: style.bg,
    paperTexture: true,
    paperGrainIntensity: style.grain,
    pageNumberVisible: false,
    presetId: 'gallery-center',
    elements: PRESET_LAYOUTS[0].createElements(style.bg, style.ink),
  };
}

/** Default magazine: Solid Cover (English only) + Clean Empty-Frame White Body Pages + Matching Back Cover */
export function createDefaultMagazine(): Magazine {
  const paper = PAPER_STYLES['gallery-white'];
  const palette = COVER_PALETTES[0];
  const cover = createCoverPage(
    'LIGHT\n& FORM',
    '',
    '01',
    palette,
    fontFamilyById('bodoni')
  );

  const page2: MagazinePage = {
    id: uid('page'),
    kind: 'body',
    backgroundColor: paper.bg,
    paperTexture: true,
    paperGrainIntensity: paper.grain,
    pageNumberVisible: false,
    presetId: 'gallery-center',
    elements: PRESET_LAYOUTS[0].createElements(paper.bg, paper.ink),
  };

  const page3: MagazinePage = {
    id: uid('page'),
    kind: 'body',
    backgroundColor: paper.bg,
    paperTexture: true,
    paperGrainIntensity: paper.grain,
    pageNumberVisible: false,
    presetId: 'split-left',
    elements: PRESET_LAYOUTS[1].createElements(paper.bg, paper.ink),
  };

  const backCover = createBackCoverPage(palette.bg);

  const now = Date.now();
  return {
    id: uid('mag'),
    title: 'LIGHT & FORM',
    subtitle: '',
    issue: '01',
    aspectRatio: '3:4',
    paperStyle: 'gallery-white',
    createdAt: now,
    updatedAt: now,
    pages: [cover, page2, page3, backCover],
  };
}
