export type LayoutPresetId = 'grid-5x5' | 'grid-4x6' | 'grid-3x7' | 'receipt-80mm';

export type PageSizeId = 'a4' | 'letter';

export type OrientationId = 'landscape' | 'portrait';

export type PackageMode = 'single-pdf' | 'zip-by-roll' | 'zip-booklets';

export interface LayoutPresetSpec {
  id: LayoutPresetId;
  label: string;
  description: string;
  columns: number;
  rows: number;
  defaultOrientation: OrientationId;
  isThermalReceipt?: boolean;
}

export interface VoucherTicket {
  id: string;
  rollId: string;
  rollNumber: string;
  ticketNumber: number;
  formattedTicketNumber: string;
  code: string;
}

export interface VoucherRoll {
  id: string;
  name: string;
  filename: string;
  rollNumber: string;
  displayPrefix: string;
  planText: string;
  totalTickets: number;
  rollBits?: number;
  ticketBits?: number;
  checksumBits?: number;
  magicInitializer?: string;
  characterSet?: string;
  tickets: VoucherTicket[];
  sourceType: 'builtin' | 'uploaded';
}

export interface TemplateConfig {
  brandTitle: string;
  voucherLabel: string;
  planText: string;
  footerInstruction: string;
  prefixOverride: string;
  useRollAsPrefix: boolean;
  layoutPreset: LayoutPresetId;
  pageSize: PageSizeId;
  orientation: OrientationId;
  showCutMarks: boolean;
  accentColor: string;
}

export interface PackageOptions {
  mode: PackageMode;
  bookletSize: number;
  rangeStart: number;
  rangeEnd: number;
  includeManifest: boolean;
}
