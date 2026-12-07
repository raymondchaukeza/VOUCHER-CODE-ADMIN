import type { LayoutPresetId, LayoutPresetSpec, VoucherRoll, VoucherTicket } from '../types/voucher';

export const LAYOUT_PRESETS: Record<LayoutPresetId, LayoutPresetSpec> = {
  'grid-5x5': {
    id: 'grid-5x5',
    label: '5 × 5 Cut Sheet',
    description: '25 slips per landscape sheet (matches sample)',
    columns: 5,
    rows: 5,
    defaultOrientation: 'landscape',
  },
  'grid-4x6': {
    id: 'grid-4x6',
    label: '4 × 6 Cut Sheet',
    description: '24 larger slips per portrait sheet',
    columns: 4,
    rows: 6,
    defaultOrientation: 'portrait',
  },
  'grid-3x7': {
    id: 'grid-3x7',
    label: '3 × 7 Wide Sheet',
    description: '21 wide slips for long codes',
    columns: 3,
    rows: 7,
    defaultOrientation: 'portrait',
  },
  'receipt-80mm': {
    id: 'receipt-80mm',
    label: '80mm Thermal Slip',
    description: 'Single-column POS receipt tickets',
    columns: 1,
    rows: 4,
    defaultOrientation: 'portrait',
    isThermalReceipt: true,
  },
};

export interface ParseCsvOptions {
  id?: string;
  filename: string;
  sourceType?: 'builtin' | 'uploaded';
  defaultPlanText?: string;
}

function stripQuotes(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function padTicketNumber(ticketNumber: number, width = 4): string {
  return String(Math.max(0, ticketNumber)).padStart(width, '0');
}

export function extractRollNumber(comments: string[], filename: string): string {
  for (const line of comments) {
    const rollMatch = line.match(/for\s+Roll\s+(\d+)/i);
    if (rollMatch?.[1]) {
      return rollMatch[1];
    }
  }
  const fileMatch = filename.match(/roll[-_ ]?(\d+)/i);
  if (fileMatch?.[1]) {
    return fileMatch[1];
  }
  const anyDigits = filename.match(/(\d+)/);
  if (anyDigits?.[1]) {
    return anyDigits[1];
  }
  return '01';
}

export function parseVoucherCsv(content: string, options: ParseCsvOptions): VoucherRoll {
  const lines = content.split(/\r?\n/);
  const comments: string[] = [];
  const rawCodes: string[] = [];

  let rollBits: number | undefined;
  let ticketBits: number | undefined;
  let checksumBits: number | undefined;
  let magicInitializer: string | undefined;
  let characterSet: string | undefined;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }
    if (trimmed.startsWith('#')) {
      const commentBody = trimmed.slice(1).trim();
      comments.push(commentBody);

      const rollBitsMatch = commentBody.match(/^Nr of Roll Bits\s+(\d+)/i);
      if (rollBitsMatch) rollBits = Number(rollBitsMatch[1]);

      const ticketBitsMatch = commentBody.match(/^Nr of Ticket Bits\s+(\d+)/i);
      if (ticketBitsMatch) ticketBits = Number(ticketBitsMatch[1]);

      const checksumMatch = commentBody.match(/^Nr of Checksum Bits\s+(\d+)/i);
      if (checksumMatch) checksumBits = Number(checksumMatch[1]);

      const magicMatch = commentBody.match(/^magic initializer\s+(.+)$/i);
      if (magicMatch) magicInitializer = magicMatch[1].trim();

      const charsetMatch = commentBody.match(/^Character Set used\s+(.+)$/i);
      if (charsetMatch) characterSet = charsetMatch[1].trim();

      continue;
    }

    // Handle multi-column CSV lines cleanly by picking the first non-empty cell or 'code' cell
    const cells = trimmed.split(',').map(stripQuotes).filter(Boolean);
    if (cells.length === 0) {
      continue;
    }

    const firstCell = cells[0];
    // Skip generic CSV header rows if present
    if (
      rawCodes.length === 0 &&
      /^(code|voucher|voucher_code|pin|ticket|token)$/i.test(firstCell)
    ) {
      continue;
    }

    rawCodes.push(firstCell);
  }

  if (rawCodes.length === 0) {
    throw new Error(`No voucher codes found in "${options.filename}".`);
  }

  const rollNumber = extractRollNumber(comments, options.filename);
  const rollId = options.id ?? `roll-${rollNumber}-${options.filename.replace(/[^a-z0-9]/gi, '').toLowerCase()}`;

  const tickets: VoucherTicket[] = rawCodes.map((code, index) => {
    const ticketNumber = index + 1;
    return {
      id: `${rollId}-${ticketNumber}`,
      rollId,
      rollNumber,
      ticketNumber,
      formattedTicketNumber: padTicketNumber(ticketNumber, 4),
      code,
    };
  });

  return {
    id: rollId,
    name: `Roll ${rollNumber}`,
    filename: options.filename,
    rollNumber,
    displayPrefix: rollNumber.padStart(3, '0'),
    planText: options.defaultPlanText ?? 'R2.00 · 30 MINUTES ACCESS',
    totalTickets: tickets.length,
    rollBits,
    ticketBits,
    checksumBits,
    magicInitializer,
    characterSet,
    tickets,
    sourceType: options.sourceType ?? 'uploaded',
  };
}

export function formatVoucherSerial(
  ticket: VoucherTicket,
  options: { useRollAsPrefix: boolean; prefixOverride: string; rollDisplayPrefix?: string }
): string {
  const prefix = options.useRollAsPrefix
    ? (options.rollDisplayPrefix || ticket.rollNumber.padStart(3, '0'))
    : (options.prefixOverride.trim() || '996');
  return `${prefix}-${ticket.formattedTicketNumber}`;
}

export interface TicketFilterOptions {
  searchQuery: string;
  rangeStart?: number;
  rangeEnd?: number;
}

export function filterTickets(
  tickets: VoucherTicket[],
  filter: TicketFilterOptions
): VoucherTicket[] {
  const query = filter.searchQuery.trim().toLowerCase();
  const min = filter.rangeStart && filter.rangeStart > 0 ? filter.rangeStart : 1;
  const max = filter.rangeEnd && filter.rangeEnd > 0 ? filter.rangeEnd : Number.POSITIVE_INFINITY;

  return tickets.filter((ticket) => {
    if (ticket.ticketNumber < min || ticket.ticketNumber > max) {
      return false;
    }
    if (!query) {
      return true;
    }
    return (
      ticket.code.toLowerCase().includes(query) ||
      ticket.formattedTicketNumber.includes(query) ||
      `${ticket.rollNumber}-${ticket.formattedTicketNumber}`.toLowerCase().includes(query)
    );
  });
}

export function paginateTickets(
  tickets: VoucherTicket[],
  pageIndex: number,
  perPage: number
): { items: VoucherTicket[]; totalPages: number; currentPage: number } {
  const safePerPage = Math.max(1, perPage);
  const totalPages = Math.max(1, Math.ceil(tickets.length / safePerPage));
  const currentPage = Math.min(Math.max(0, pageIndex), totalPages - 1);
  const start = currentPage * safePerPage;
  return {
    items: tickets.slice(start, start + safePerPage),
    totalPages,
    currentPage,
  };
}

export function chunkIntoBooklets<T>(items: T[], bookletSize: number): T[][] {
  const safeSize = Math.max(1, bookletSize);
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    chunks.push(items.slice(i, i + safeSize));
  }
  return chunks;
}
