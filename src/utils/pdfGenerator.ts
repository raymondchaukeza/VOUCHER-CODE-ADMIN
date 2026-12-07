import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import type {
  PackageOptions,
  TemplateConfig,
  VoucherRoll,
  VoucherTicket,
} from '../types/voucher';
import {
  LAYOUT_PRESETS,
  chunkIntoBooklets,
  formatVoucherSerial,
  padTicketNumber,
} from './csvParser';

export interface SheetGeometry {
  pageWidthMm: number;
  pageHeightMm: number;
  marginXMm: number;
  marginYMm: number;
  gapXMm: number;
  gapYMm: number;
  columns: number;
  rows: number;
  cardWidthMm: number;
  cardHeightMm: number;
  perPage: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [13, 148, 136]; // #0d9488 teal fallback
}

export function computeSheetGeometry(config: TemplateConfig): SheetGeometry {
  const preset = LAYOUT_PRESETS[config.layoutPreset];

  if (preset.isThermalReceipt) {
    const pageWidthMm = 80;
    const pageHeightMm = 56;
    const marginXMm = 4;
    const marginYMm = 4;
    return {
      pageWidthMm,
      pageHeightMm,
      marginXMm,
      marginYMm,
      gapXMm: 0,
      gapYMm: 0,
      columns: 1,
      rows: 1,
      cardWidthMm: pageWidthMm - marginXMm * 2,
      cardHeightMm: pageHeightMm - marginYMm * 2,
      perPage: 1,
    };
  }

  const baseWidth = config.pageSize === 'letter' ? 215.9 : 210;
  const baseHeight = config.pageSize === 'letter' ? 279.4 : 297;
  const isLandscape = config.orientation === 'landscape';
  const pageWidthMm = isLandscape ? baseHeight : baseWidth;
  const pageHeightMm = isLandscape ? baseWidth : baseHeight;

  const marginXMm = 7;
  const marginYMm = 7;
  const gapXMm = 3.2;
  const gapYMm = 3.2;
  const columns = preset.columns;
  const rows = preset.rows;

  const usableW = pageWidthMm - marginXMm * 2 - gapXMm * (columns - 1);
  const usableH = pageHeightMm - marginYMm * 2 - gapYMm * (rows - 1);

  return {
    pageWidthMm,
    pageHeightMm,
    marginXMm,
    marginYMm,
    gapXMm,
    gapYMm,
    columns,
    rows,
    cardWidthMm: usableW / columns,
    cardHeightMm: usableH / rows,
    perPage: columns * rows,
  };
}

function fitFontSize(
  doc: jsPDF,
  text: string,
  maxWidthMm: number,
  maxFontPt: number,
  minFontPt: number
): number {
  let size = maxFontPt;
  while (size > minFontPt) {
    doc.setFontSize(size);
    if (doc.getTextWidth(text) <= maxWidthMm) {
      return size;
    }
    size -= 0.4;
  }
  return minFontPt;
}

function drawVoucherSlip(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  ticket: VoucherTicket,
  config: TemplateConfig,
  rollMap: Map<string, VoucherRoll>
) {
  const roll = rollMap.get(ticket.rollId);
  const planText = roll?.planText || config.planText;
  const serial = formatVoucherSerial(ticket, {
    useRollAsPrefix: config.useRollAsPrefix,
    prefixOverride: config.prefixOverride,
    rollDisplayPrefix: roll?.displayPrefix,
  });

  const accentRgb = hexToRgb(config.accentColor);
  const paddingX = Math.max(2.2, w * 0.055);
  const innerW = w - paddingX * 2;
  const centerX = x + w / 2;

  // Outer card background + dashed border (matching sample image)
  doc.setFillColor(255, 255, 255);
  if (config.showCutMarks) {
    doc.setDrawColor(142, 164, 170);
    doc.setLineWidth(0.28);
    doc.setLineDashPattern([1.2, 0.95], 0);
    doc.roundedRect(x, y, w, h, 2, 2, 'FD');
    doc.setLineDashPattern([], 0);
  } else {
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.22);
    doc.roundedRect(x, y, w, h, 2, 2, 'FD');
  }

  // Proportional vertical positions inside slip
  const titleY = y + h * 0.21;
  const subtitleY = y + h * 0.345;
  const planY = y + h * 0.455;
  const boxY = y + h * 0.515;
  const boxH = h * 0.245;
  const footerY = y + h * 0.895;

  // Scale reference against 52mm x 37mm default card
  const scale = Math.min(w / 52, h / 37);

  // 1. Brand Title
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  const titleText = (config.brandTitle || 'NATIONAL INTERNET TERMINAL').toUpperCase();
  const titlePt = fitFontSize(doc, titleText, innerW, 7.6 * scale, 5.2);
  doc.setFontSize(titlePt);
  doc.text(titleText, centerX, titleY, { align: 'center' });

  // 2. Subtitle: WI-FI VOUCHER | 030-0001
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  const subtitleText = `${(config.voucherLabel || 'WI-FI VOUCHER').toUpperCase()} | ${serial}`;
  const subtitlePt = fitFontSize(doc, subtitleText, innerW, 6.7 * scale, 4.8);
  doc.setFontSize(subtitlePt);
  doc.text(subtitleText, centerX, subtitleY, { align: 'center' });

  // 3. Plan line: R2.00 · 30 MINUTES ACCESS
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(
    Math.max(0, accentRgb[0] - 12),
    Math.max(0, accentRgb[1] - 20),
    Math.max(0, accentRgb[2] - 18)
  );
  const planUpper = (planText || '').toUpperCase();
  const planPt = fitFontSize(doc, planUpper, innerW, 5.5 * scale, 4.2);
  doc.setFontSize(planPt);
  doc.text(planUpper, centerX, planY, { align: 'center' });

  // 4. Code Box
  const boxX = x + paddingX;
  const boxW = innerW;
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.15);
  doc.roundedRect(boxX, boxY, boxW, boxH, 1.3, 1.3, 'FD');

  doc.setFont('courier', 'bold');
  doc.setTextColor(15, 23, 42);
  const codePt = fitFontSize(doc, ticket.code, boxW - 3.2, 10.2 * scale, 5.5);
  doc.setFontSize(codePt);
  // Vertically center courier text inside box
  const codeBaselineY = boxY + boxH / 2 + codePt * 0.12;
  doc.text(ticket.code, centerX, codeBaselineY, { align: 'center' });

  // 5. Footer Instruction
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  const footerText = config.footerInstruction || 'Enter code on the hotspot login page.';
  const footerPt = fitFontSize(doc, footerText, innerW, 5.7 * scale, 4.3);
  doc.setFontSize(footerPt);
  doc.text(footerText, centerX, footerY, { align: 'center' });
}

export function buildPdfDocument(
  tickets: VoucherTicket[],
  rolls: VoucherRoll[],
  config: TemplateConfig
): jsPDF {
  const geom = computeSheetGeometry(config);
  const isThermal = Boolean(LAYOUT_PRESETS[config.layoutPreset].isThermalReceipt);
  const rollMap = new Map(rolls.map((r) => [r.id, r]));

  const doc = new jsPDF({
    orientation: isThermal ? 'landscape' : config.orientation,
    unit: 'mm',
    format: isThermal ? [geom.pageWidthMm, geom.pageHeightMm] : config.pageSize,
    compress: true,
  });

  if (tickets.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.text('No voucher tickets selected.', 20, 20);
    return doc;
  }

  for (let i = 0; i < tickets.length; i++) {
    const indexOnPage = i % geom.perPage;
    if (i > 0 && indexOnPage === 0) {
      doc.addPage(
        isThermal ? [geom.pageWidthMm, geom.pageHeightMm] : config.pageSize,
        isThermal ? 'landscape' : config.orientation
      );
    }

    const col = indexOnPage % geom.columns;
    const row = Math.floor(indexOnPage / geom.columns);
    const x = geom.marginXMm + col * (geom.cardWidthMm + geom.gapXMm);
    const y = geom.marginYMm + row * (geom.cardHeightMm + geom.gapYMm);

    drawVoucherSlip(
      doc,
      x,
      y,
      geom.cardWidthMm,
      geom.cardHeightMm,
      tickets[i],
      config,
      rollMap
    );
  }

  return doc;
}

export function buildPdfUint8Array(
  tickets: VoucherTicket[],
  rolls: VoucherRoll[],
  config: TemplateConfig
): Uint8Array {
  const doc = buildPdfDocument(tickets, rolls, config);
  const arrayBuffer = doc.output('arraybuffer');
  return new Uint8Array(arrayBuffer);
}

export interface GeneratedArtifact {
  filename: string;
  mimeType: string;
  blob: Blob;
  totalFiles: number;
  totalTickets: number;
  totalPages: number;
}

function buildManifestText(
  tickets: VoucherTicket[],
  rolls: VoucherRoll[],
  config: TemplateConfig,
  packageOptions: PackageOptions,
  fileDescriptions: string[]
): string {
  const lines: string[] = [
    'VOUCHERPRINT STUDIO — PACKAGE MANIFEST',
    `Generated: ${new Date().toISOString()}`,
    `Brand Title: ${config.brandTitle}`,
    `Layout Preset: ${LAYOUT_PRESETS[config.layoutPreset].label} (${config.pageSize.toUpperCase()} ${config.orientation})`,
    `Package Mode: ${packageOptions.mode}`,
    `Total Packaged Tickets: ${tickets.length}`,
    '',
    'ROLLS INCLUDED:',
  ];

  for (const roll of rolls) {
    const countInPackage = tickets.filter((t) => t.rollId === roll.id).length;
    if (countInPackage > 0) {
      lines.push(
        `- ${roll.name} (${roll.filename}): ${countInPackage} tickets | Plan: ${roll.planText}`
      );
    }
  }

  lines.push('', 'FILES IN ARCHIVE:');
  for (const desc of fileDescriptions) {
    lines.push(`- ${desc}`);
  }

  return lines.join('\n');
}

export async function generateExportArtifact(
  tickets: VoucherTicket[],
  rolls: VoucherRoll[],
  config: TemplateConfig,
  packageOptions: PackageOptions,
  onProgress?: (percent: number, label: string) => void
): Promise<GeneratedArtifact> {
  const geom = computeSheetGeometry(config);

  if (packageOptions.mode === 'single-pdf') {
    onProgress?.(25, 'Rendering vector PDF slips...');
    const doc = buildPdfDocument(tickets, rolls, config);
    const totalPages = doc.getNumberOfPages();
    onProgress?.(90, 'Finalizing PDF file...');
    const blob = doc.output('blob');
    const uniqueRolls = Array.from(new Set(tickets.map((t) => t.rollNumber)));
    const suffix = uniqueRolls.length === 1 ? `roll${uniqueRolls[0]}` : 'combined';
    onProgress?.(100, 'Ready');
    return {
      filename: `vouchers_${suffix}_${tickets.length}pcs.pdf`,
      mimeType: 'application/pdf',
      blob,
      totalFiles: 1,
      totalTickets: tickets.length,
      totalPages,
    };
  }

  const zip = new JSZip();
  const fileDescriptions: string[] = [];
  let totalPages = 0;

  if (packageOptions.mode === 'zip-by-roll') {
    const rollsWithTickets = rolls
      .map((roll) => ({
        roll,
        rollTickets: tickets.filter((t) => t.rollId === roll.id),
      }))
      .filter((entry) => entry.rollTickets.length > 0);

    for (let i = 0; i < rollsWithTickets.length; i++) {
      const { roll, rollTickets } = rollsWithTickets[i];
      onProgress?.(
        Math.round(((i + 0.5) / Math.max(1, rollsWithTickets.length)) * 80),
        `Building ${roll.name} PDF (${rollTickets.length} slips)...`
      );
      const doc = buildPdfDocument(rollTickets, rolls, config);
      const pages = doc.getNumberOfPages();
      totalPages += pages;
      const pdfBytes = new Uint8Array(doc.output('arraybuffer'));
      const pdfName = `vouchers_roll_${roll.rollNumber}_${rollTickets.length}pcs.pdf`;
      zip.file(pdfName, pdfBytes);
      fileDescriptions.push(`${pdfName} (${rollTickets.length} tickets, ${pages} pages)`);
    }
  } else {
    // zip-booklets
    const bookletSize = Math.max(1, packageOptions.bookletSize || 100);
    const rollsWithTickets = rolls
      .map((roll) => ({
        roll,
        rollTickets: tickets.filter((t) => t.rollId === roll.id),
      }))
      .filter((entry) => entry.rollTickets.length > 0);

    let step = 0;
    const totalChunksEstimate = rollsWithTickets.reduce(
      (sum, entry) => sum + Math.ceil(entry.rollTickets.length / bookletSize),
      0
    );

    for (const { roll, rollTickets } of rollsWithTickets) {
      const chunks = chunkIntoBooklets(rollTickets, bookletSize);
      for (const chunk of chunks) {
        step += 1;
        const firstNum = padTicketNumber(chunk[0].ticketNumber, 4);
        const lastNum = padTicketNumber(chunk[chunk.length - 1].ticketNumber, 4);
        onProgress?.(
          Math.round((step / Math.max(1, totalChunksEstimate)) * 80),
          `Packaging Roll ${roll.rollNumber} booklet ${firstNum}-${lastNum}...`
        );
        const doc = buildPdfDocument(chunk, rolls, config);
        const pages = doc.getNumberOfPages();
        totalPages += pages;
        const pdfBytes = new Uint8Array(doc.output('arraybuffer'));
        const pdfName = `roll_${roll.rollNumber}/booklet_${firstNum}-${lastNum}.pdf`;
        zip.file(pdfName, pdfBytes);
        fileDescriptions.push(`${pdfName} (${chunk.length} tickets, ${pages} pages)`);
      }
    }
  }

  if (packageOptions.includeManifest) {
    const manifest = buildManifestText(
      tickets,
      rolls,
      config,
      packageOptions,
      fileDescriptions
    );
    zip.file('manifest.txt', manifest);
    fileDescriptions.push('manifest.txt (package summary)');
  }

  onProgress?.(90, 'Compressing ZIP bundle...');
  const blob = await zip.generateAsync({ type: 'blob' });
  onProgress?.(100, 'Ready');

  return {
    filename:
      packageOptions.mode === 'zip-by-roll'
        ? `voucher_rolls_package_${tickets.length}pcs.zip`
        : `voucher_booklets_package_${tickets.length}pcs.zip`,
    mimeType: 'application/zip',
    blob,
    totalFiles: fileDescriptions.length,
    totalTickets: tickets.length,
    totalPages: totalPages || Math.ceil(tickets.length / geom.perPage),
  };
}
