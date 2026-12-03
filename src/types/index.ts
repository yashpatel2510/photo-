export type Unit = 'mm' | 'cm' | 'in';

export type WorkspaceMode = 'official' | 'studio';

export type PageOrientation = 'portrait' | 'landscape';

export type GridAlignment = 'center' | 'top-left' | 'top-center';

export type MarginPresetId =
  | 'standard'
  | 'compact'
  | 'easy-cutting'
  | 'inkjet-safe'
  | 'borderless'
  | 'custom';

export type BorderStyle = 'none' | 'black' | 'grey' | 'custom';

export type CuttingLineStyle = 'none' | 'dashed' | 'solid';

export type OuterCutBorderStyle = 'none' | 'dotted' | 'dashed' | 'solid';

export interface StudioFrameSettings {
  enabled: boolean;
  whiteMarginMm: number;
  topMarginExtraMm: number;
  innerBorderColor: string;
  innerBorderThicknessMm: number;
  outerCutBorder: OuterCutBorderStyle;
  outerCutColor: string;
  jobCode: string;
}

export type LanguageCode = 'en' | 'hi' | 'gu';

export type ThemePreference = 'system' | 'light' | 'dark';

export type PageRoute =
  | 'home'
  | 'photo-maker'
  | 'print-studio'
  | 'digital-resizer'
  | 'size-guide'
  | 'how-to-use'
  | 'settings'
  | 'privacy'
  | 'terms';

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MarginsMm {
  top: number;
  right: number;
  bottom: number;
  left: number;
  linked: boolean;
  preset: MarginPresetId;
}

export interface GapsMm {
  x: number;
  y: number;
  linked: boolean;
}

export type PresetCategory =
  | 'official-reference'
  | 'general-studio'
  | 'digital-only';

export type StudioSubCategory =
  | 'standard-mm'
  | 'standard-in'
  | 'school'
  | 'college'
  | 'employee-id'
  | 'exam'
  | 'job'
  | 'government-custom';

export type VerificationStatus =
  | 'verified-reference'
  | 'unverified-candidate'
  | 'general-template';

export interface HeadGeometryRule {
  headHeightMinMm?: number;
  headHeightMaxMm?: number;
  chinToCrownMinMm?: number;
  chinToCrownMaxMm?: number;
  faceCoverageMinPct?: number;
  faceCoverageMaxPct?: number;
  eyeLineFromBottomMinMm?: number;
  eyeLineFromBottomMaxMm?: number;
  defaultCrownRatio: number;
  defaultEyeRatio: number;
  defaultChinRatio: number;
  notes: string;
}

export interface EditingRestrictions {
  allowColorAdjustments: boolean;
  allowBackgroundReplacement: boolean;
  allowSharpening: boolean;
  requireUneditedOriginal: boolean;
  notes: string;
}

export interface DigitalRequirement {
  widthPx: number;
  heightPx: number;
  minWidthPx?: number;
  maxWidthPx?: number;
  minHeightPx?: number;
  maxHeightPx?: number;
  fileSizeRangeText: string;
  formats: string[];
  notes: string;
}

export interface PhotoPreset {
  id: string;
  version: string;
  country: string;
  countryCode: string;
  name: string;
  documentType: string;
  applicationChannel: string;
  category: PresetCategory;
  studioSubCategory?: StudioSubCategory;
  widthMm: number;
  heightMm: number;
  minWidthMm?: number;
  maxWidthMm?: number;
  minHeightMm?: number;
  maxHeightMm?: number;
  aspectLocked: boolean;
  digitalRequirement?: DigitalRequirement;
  fileFormats: string[];
  fileSizeLimitText: string;
  background: string;
  headGeometry: HeadGeometryRule;
  photoAge: string;
  editingRestrictions: EditingRestrictions;
  photographerRules: string;
  sourceUrl?: string;
  verificationDate?: string;
  verificationStatus: VerificationStatus;
  warnings: string[];
}

export interface OfficialSourceEntry {
  id: string;
  country: string;
  authority: string;
  title: string;
  url: string;
  channel: string;
  notes: string;
}

export interface PaperPreset {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  category: 'iso' | 'photo' | 'north-america' | 'custom';
}

export interface ImageAdjustments {
  brightness: number; // -50 to 50
  contrast: number; // -50 to 50
  exposure: number; // -50 to 50
  saturation: number; // -100 to 50
  temperature: number; // -50 to 50
  sharpness: number; // 0 to 100
  grayscale: boolean;
  whitenPaper: boolean;
}

export interface NameDateStripSettings {
  enabled: boolean;
  fullName: string;
  dateText: string;
  stripHeightPct: number; // 10..22
  uppercase: boolean;
}

export interface BackgroundSettings {
  mode: 'original' | 'solid' | 'transparent';
  colorHex: string;
  featherPx: number;
  tolerance: number;
  seedPoint?: { xNorm: number; yNorm: number } | null;
}

export interface FaceGuideState {
  visible: boolean;
  crownRatio: number; // 0 to 1 from top
  eyeRatio: number;
  chinRatio: number;
  centerOffsetPct: number; // -20 to 20
}

export interface CropTransformState {
  crop: { x: number; y: number };
  zoom: number;
  rotation90: 0 | 90 | 180 | 270;
  fineRotation: number; // -45 to 45
  croppedAreaPixels: PixelRect | null;
}

export interface SourceImageMeta {
  id: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  naturalWidth: number;
  naturalHeight: number;
  exifOrientation: number;
  objectUrl: string;
}

export interface DetectedFaceInfo {
  available: boolean;
  provider: 'mediapipe' | 'unavailable';
  faceCount: number;
  boundingBox?: PixelRect;
  eyeLeft?: { x: number; y: number };
  eyeRight?: { x: number; y: number };
  tiltDegrees?: number;
  error?: string;
}

export type QualityCheckStatus =
  | 'passed'
  | 'warning'
  | 'failed'
  | 'manual-review';

export interface QualityCheckItem {
  id: string;
  title: string;
  status: QualityCheckStatus;
  detail: string;
  actionHint?: string;
}

export interface PrintSheetSettings {
  paperId: string;
  customPaperWidthMm: number;
  customPaperHeightMm: number;
  orientation: PageOrientation;
  dpi: number;
  margins: MarginsMm;
  gaps: GapsMm;
  alignment: GridAlignment;
  manualRows: number | null;
  manualCols: number | null;
  allowRotatedPacking: boolean;
  quantityMode: 'fill-page' | 'custom';
  requestedCopies: number;
  fillFinalPage: boolean;
  skipFirstSlots: number;
  borderStyle: BorderStyle;
  borderColor: string;
  borderThicknessMm: number;
  cuttingLines: CuttingLineStyle;
  cornerCropMarks: boolean;
  showGridGuides: boolean;
  showRulers: boolean;
  studioFrame: StudioFrameSettings;
}

export interface PlacedPhotoSlot {
  id: string;
  pageIndex: number;
  col: number;
  row: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotated: boolean;
  customerId?: string;
  caption?: string;
  locked?: boolean;
}

export interface LayoutEngineResult {
  valid: boolean;
  error?: string;
  paperWidthMm: number;
  paperHeightMm: number;
  usableWidthMm: number;
  usableHeightMm: number;
  photoWidthMm: number;
  photoHeightMm: number;
  maxCols: number;
  maxRows: number;
  cols: number;
  rows: number;
  capacityPerPage: number;
  rotatedCapacityPerPage: number;
  gridWidthMm: number;
  gridHeightMm: number;
  startXMm: number;
  startYMm: number;
  totalCopies: number;
  pagesRequired: number;
  unusedAreaPct: number;
  slots: PlacedPhotoSlot[];
  skippedSlots?: PlacedPhotoSlot[];
  warnings: string[];
}

export interface CalibrationPreference {
  enabled: boolean;
  scaleX: number;
  scaleY: number;
  measuredWidthMm: number;
  measuredHeightMm: number;
  printerLabel: string;
}

export interface StudioBatchCustomer {
  id: string;
  name: string;
  dateLabel: string;
  referenceLabel: string;
  showCaption: boolean;
  sourceMeta: SourceImageMeta;
  transform: CropTransformState;
  adjustments: ImageAdjustments;
  background: BackgroundSettings;
  processedDataUrl: string | null;
  croppedWidthPx: number;
  croppedHeightPx: number;
  presetId: string;
  widthMm: number;
  heightMm: number;
  copies: number;
  locked: boolean;
}

export interface UserPreferences {
  defaultPresetId: string;
  defaultPaperId: string;
  defaultDpi: number;
  defaultMargins: MarginsMm;
  defaultGaps: GapsMm;
  defaultOrientation: PageOrientation;
  defaultCuttingLines: CuttingLineStyle;
  defaultCornerCropMarks: boolean;
  theme: ThemePreference;
  unit: Unit;
  language: LanguageCode;
  calibration: CalibrationPreference;
}

export interface SheetPersonEntry {
  id: string;
  label: string;
  dataUrl: string;
  copies: number;
}

export interface RecentSavedJob {
  id: string;
  savedAt: number;
  label: string;
  fileName: string;
  presetId: string;
  paperId: string;
  jobCode: string;
  widthMm: number;
  heightMm: number;
  croppedWidthPx: number;
  croppedHeightPx: number;
  dataUrl: string;
}
