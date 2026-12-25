export type AspectRatio = '3:4' | '9:16' | '4:5' | '2:3' | '1:1' | 'A4';

export type PaperStyle =
  | 'matte-ivory'
  | 'gallery-white'
  | 'editorial-cream'
  | 'fine-art-cool'
  | 'obsidian';

export type ElementType = 'photo' | 'text' | 'handwriting';

export interface BaseElement {
  id: string;
  type: ElementType;
  /** Percentage of page width (0-100) */
  x: number;
  /** Percentage of page height (0-100) */
  y: number;
  /** Percentage of page width (0-100) */
  w: number;
  /** Percentage of page height (0-100) */
  h: number;
  /** Degrees */
  rotation: number;
  zIndex: number;
  opacity: number;
  locked?: boolean;
}

export type PhotoFrame = 'none' | 'thin-border' | 'polaroid' | 'shadow' | 'rounded';
export type PhotoFilter = 'none' | 'bw' | 'warm-film' | 'cool-film' | 'fade';

export interface PhotoElement extends BaseElement {
  type: 'photo';
  src: string;
  fit: 'cover' | 'contain';
  frame: PhotoFrame;
  borderRadius: number;
  filter: PhotoFilter;
  placeholderLabel?: string;
}

export interface TextElement extends BaseElement {
  type: 'text';
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  fontStyle: 'normal' | 'italic';
  color: string;
  backgroundColor: string;
  textAlign: 'left' | 'center' | 'right';
  lineHeight: number;
  letterSpacing: number;
  writingMode: 'horizontal' | 'vertical';
  uppercase?: boolean;
}

export interface HandwritingElement extends BaseElement {
  type: 'handwriting';
  src: string;
  blendMode: 'normal' | 'multiply' | 'screen';
  removeWhiteBg: boolean;
  whiteThreshold: number;
  tintColor?: string;
}

export type PageElement = PhotoElement | TextElement | HandwritingElement;

export interface MagazinePage {
  id: string;
  kind: 'cover' | 'body' | 'back-cover';
  backgroundColor: string;
  /** Optional cover photo background with blur & overlay scrim */
  coverBgImage?: string;
  coverBgBlur?: number;
  coverBgOverlayColor?: string;
  coverBgOverlayOpacity?: number;
  paperTexture: boolean;
  paperGrainIntensity: number;
  elements: PageElement[];
  pageNumberVisible: boolean;
  presetId?: string;
}

export interface Magazine {
  id: string;
  title: string;
  subtitle: string;
  issue: string;
  aspectRatio: AspectRatio;
  paperStyle: PaperStyle;
  createdAt: number;
  updatedAt: number;
  pages: MagazinePage[];
}

export interface FontOption {
  id: string;
  name: string;
  label: string;
  family: string;
  category: 'serif' | 'sans' | 'handwriting' | 'display';
  sample: string;
}

export interface CoverPalette {
  id: string;
  name: string;
  bg: string;
  fg: string;
  accent: string;
}

export interface PresetLayout {
  id: string;
  name: string;
  englishName: string;
  description: string;
  createElements: (paperBg: string, inkColor: string) => PageElement[];
}
