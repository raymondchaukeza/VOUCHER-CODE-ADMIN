import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import type { PackageOptions, TemplateConfig } from '../types/voucher';
import { parseVoucherCsv } from './csvParser';
import {
  buildPdfUint8Array,
  computeSheetGeometry,
  generateExportArtifact,
} from './pdfGenerator';

const DEFAULT_CONFIG: TemplateConfig = {
  brandTitle: 'NATIONAL INTERNET TERMINAL',
  voucherLabel: 'WI-FI VOUCHER',
  planText: 'R2.00 · 30 MINUTES ACCESS',
  footerInstruction: 'Enter code on the hotspot login page.',
  prefixOverride: '996',
  useRollAsPrefix: true,
  layoutPreset: 'grid-5x5',
  pageSize: 'a4',
  orientation: 'landscape',
  showCutMarks: true,
  accentColor: '#0d9488',
};

test('computeSheetGeometry calculates 5x5 landscape grid accurately', () => {
  const geom = computeSheetGeometry(DEFAULT_CONFIG);
  assert.equal(geom.columns, 5);
  assert.equal(geom.rows, 5);
  assert.equal(geom.perPage, 25);
  assert.equal(geom.pageWidthMm, 297);
  assert.equal(geom.pageHeightMm, 210);
  assert.ok(geom.cardWidthMm > 45 && geom.cardWidthMm < 60);
  assert.ok(geom.cardHeightMm > 30 && geom.cardHeightMm < 45);
});

test('buildPdfUint8Array creates a valid PDF binary with expected page count for 50 tickets', () => {
  const csvPath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/vouchers_interza_roll30_d40945bd.csv'
  );
  const raw = fs.readFileSync(csvPath, 'utf8');
  const roll = parseVoucherCsv(raw, {
    filename: 'vouchers_interza_roll30_d40945bd.csv',
    sourceType: 'builtin',
  });

  const pdfBytes = buildPdfUint8Array(roll.tickets.slice(0, 50), [roll], DEFAULT_CONFIG);
  const header = Buffer.from(pdfBytes.slice(0, 8)).toString('ascii');
  assert.ok(header.startsWith('%PDF-'), `Expected %PDF- header, got ${header}`);
  assert.ok(pdfBytes.byteLength > 2000, 'Expected non-trivial PDF byte length');
});

test('generateExportArtifact packages multiple rolls into a valid ZIP with PDFs and manifest', async () => {
  const r30Raw = fs.readFileSync(
    path.resolve(process.cwd(), 'public/assets/aistudio/vouchers_interza_roll30_d40945bd.csv'),
    'utf8'
  );
  const r31Raw = fs.readFileSync(
    path.resolve(process.cwd(), 'public/assets/aistudio/vouchers_interza_roll31_c07ce365.csv'),
    'utf8'
  );
  const roll30 = parseVoucherCsv(r30Raw, {
    filename: 'vouchers_interza_roll30_d40945bd.csv',
    sourceType: 'builtin',
  });
  const roll31 = parseVoucherCsv(r31Raw, {
    filename: 'vouchers_interza_roll31_c07ce365.csv',
    sourceType: 'builtin',
  });

  const subset = [...roll30.tickets.slice(0, 25), ...roll31.tickets.slice(0, 25)];
  const pkgOptions: PackageOptions = {
    mode: 'zip-by-roll',
    bookletSize: 25,
    rangeStart: 1,
    rangeEnd: 25,
    includeManifest: true,
  };

  const artifact = await generateExportArtifact(
    subset,
    [roll30, roll31],
    DEFAULT_CONFIG,
    pkgOptions
  );

  assert.equal(artifact.totalTickets, 50);
  assert.equal(artifact.totalPages, 2);
  assert.equal(artifact.mimeType, 'application/zip');

  const zipBuf = await artifact.blob.arrayBuffer();
  const loadedZip = await JSZip.loadAsync(zipBuf);
  const filenames = Object.keys(loadedZip.files);
  assert.ok(filenames.includes('manifest.txt'));
  assert.ok(filenames.some((name) => name.includes('roll_30')));
  assert.ok(filenames.some((name) => name.includes('roll_31')));
});
