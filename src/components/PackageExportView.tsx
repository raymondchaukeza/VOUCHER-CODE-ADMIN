import { Package, FileText, Download, CheckCircle2 } from 'lucide-react';
import type {
  PackageMode,
  PackageOptions,
  TemplateConfig,
  VoucherRoll,
  VoucherTicket,
} from '../types/voucher';
import { LAYOUT_PRESETS } from '../utils/csvParser';
import { computeSheetGeometry } from '../utils/pdfGenerator';

interface PackageExportViewProps {
  rolls: VoucherRoll[];
  filteredTickets: VoucherTicket[];
  rangeStart: number;
  rangeEnd: number;
  onChangeRange: (start: number, end: number) => void;
  config: TemplateConfig;
  packageOptions: PackageOptions;
  onChangePackageOptions: (patch: Partial<PackageOptions>) => void;
  onGeneratePackage: () => void;
  isGenerating: boolean;
  progressPercent: number;
  progressLabel: string;
  lastExportSummary: {
    filename: string;
    totalFiles: number;
    totalTickets: number;
    totalPages: number;
  } | null;
  onRedownloadLast: () => void;
}

const MODE_CARDS: {
  id: PackageMode;
  title: string;
  subtitle: string;
  extension: string;
}[] = [
  {
    id: 'single-pdf',
    title: 'Single PDF Output File',
    subtitle: 'All selected voucher slips compiled into one print-ready vector PDF.',
    extension: '.pdf',
  },
  {
    id: 'zip-by-roll',
    title: 'Packaged ZIP by Roll',
    subtitle: 'Creates a separate PDF per CSV roll plus a package manifest summary.',
    extension: '.zip',
  },
  {
    id: 'zip-booklets',
    title: 'Packaged ZIP of Booklets',
    subtitle: 'Splits large rolls (e.g. 1,000 slips) into smaller cut booklets for distribution.',
    extension: '.zip',
  },
];

export function PackageExportView({
  rolls,
  filteredTickets,
  rangeStart,
  rangeEnd,
  onChangeRange,
  config,
  packageOptions,
  onChangePackageOptions,
  onGeneratePackage,
  isGenerating,
  progressPercent,
  progressLabel,
  lastExportSummary,
  onRedownloadLast,
}: PackageExportViewProps) {
  const geom = computeSheetGeometry(config);
  const preset = LAYOUT_PRESETS[config.layoutPreset];

  const activeRollsCount = rolls.filter((roll) =>
    filteredTickets.some((t) => t.rollId === roll.id)
  ).length;

  const estimatedPages = Math.max(1, Math.ceil(filteredTickets.length / geom.perPage));
  let estimatedFiles = 1;
  if (packageOptions.mode === 'zip-by-roll') {
    estimatedFiles = activeRollsCount + (packageOptions.includeManifest ? 1 : 0);
  } else if (packageOptions.mode === 'zip-booklets') {
    const bookletSize = Math.max(1, packageOptions.bookletSize || 100);
    const bookletCount = rolls.reduce((sum, roll) => {
      const count = filteredTickets.filter((t) => t.rollId === roll.id).length;
      return sum + (count > 0 ? Math.ceil(count / bookletSize) : 0);
    }, 0);
    estimatedFiles = bookletCount + (packageOptions.includeManifest ? 1 : 0);
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div>
          <h2 className="text-lg font-display font-bold text-slate-900">
            Package &amp; Create PDF Output
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Bundle your filtered CSV voucher tickets into a single vector PDF out file or a structured ZIP distribution package.
          </p>
        </div>

        {/* Mode Selection */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {MODE_CARDS.map((card) => {
            const active = packageOptions.mode === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onChangePackageOptions({ mode: card.id })}
                className={`p-4 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                  active
                    ? 'border-teal-600 bg-teal-50/60 ring-1 ring-teal-600'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {card.title}
                    </span>
                    <span className="text-xs font-mono text-teal-800 font-semibold">
                      {card.extension}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {card.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Ticket Range Scope */}
        <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="pkg-range-start" className="font-medium text-slate-700">
              Ticket Range
            </label>
            <input
              id="pkg-range-start"
              type="number"
              min={1}
              max={10000}
              value={rangeStart}
              onChange={(e) =>
                onChangeRange(Math.max(1, Number(e.target.value) || 1), rangeEnd)
              }
              className="w-20 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <span className="text-slate-400">to</span>
            <input
              id="pkg-range-end"
              aria-label="Package ticket range end"
              type="number"
              min={1}
              max={10000}
              value={rangeEnd}
              onChange={(e) =>
                onChangeRange(rangeStart, Math.max(1, Number(e.target.value) || 1))
              }
              className="w-20 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
            {[
              { label: '1–25', start: 1, end: 25 },
              { label: '1–100', start: 1, end: 100 },
              { label: '1–1000', start: 1, end: 1000 },
            ].map((quick) => {
              const isMatch = rangeStart === quick.start && rangeEnd === quick.end;
              return (
                <button
                  key={quick.label}
                  type="button"
                  onClick={() => onChangeRange(quick.start, quick.end)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                    isMatch
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {quick.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Booklet & Manifest Options */}
        {packageOptions.mode !== 'single-pdf' && (
          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            {packageOptions.mode === 'zip-booklets' && (
              <div>
                <label
                  htmlFor="booklet-size-select"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Slips Per Booklet PDF
                </label>
                <select
                  id="booklet-size-select"
                  value={packageOptions.bookletSize}
                  onChange={(e) =>
                    onChangePackageOptions({ bookletSize: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value={25}>25 slips (1 sheet per PDF)</option>
                  <option value={50}>50 slips (2 sheets per PDF)</option>
                  <option value={100}>100 slips (4 sheets per PDF)</option>
                  <option value={250}>250 slips (10 sheets per PDF)</option>
                  <option value={500}>500 slips (20 sheets per PDF)</option>
                </select>
              </div>
            )}

            <label className="flex items-center gap-2.5 cursor-pointer pt-4 sm:pt-0">
              <input
                type="checkbox"
                checked={packageOptions.includeManifest}
                onChange={(e) =>
                  onChangePackageOptions({ includeManifest: e.target.checked })
                }
                className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
              />
              <span className="text-xs text-slate-700">
                Include <span className="font-mono">manifest.txt</span> summary inside ZIP
              </span>
            </label>
          </div>
        )}

        {/* Package Summary Strip */}
        <div className="pt-4 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <div className="text-[11px] text-slate-500">Packaged Slips</div>
            <div className="text-lg font-display font-bold text-slate-900 tabular-nums">
              {filteredTickets.length.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Total Print Pages</div>
            <div className="text-lg font-display font-bold text-slate-900 tabular-nums">
              {estimatedPages.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Output Files</div>
            <div className="text-lg font-display font-bold text-slate-900 tabular-nums">
              {estimatedFiles}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Layout Format</div>
            <div className="text-sm font-semibold text-slate-900 mt-1 truncate">
              {preset.label}
            </div>
          </div>
        </div>

        {/* Progress / CTA */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1">
            {isGenerating ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-700">
                  <span>{progressLabel}</span>
                  <span className="tabular-nums font-mono">{progressPercent}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-teal-600 transition-all duration-150"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Using current filter &amp; template settings ({config.brandTitle}).
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={isGenerating || filteredTickets.length === 0}
            onClick={onGeneratePackage}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-40 rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            {packageOptions.mode === 'single-pdf' ? (
              <FileText className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Package className="w-4 h-4" aria-hidden="true" />
            )}
            {isGenerating
              ? 'Generating...'
              : packageOptions.mode === 'single-pdf'
              ? 'Create & Download PDF'
              : 'Create & Download Package'}
          </button>
        </div>
      </div>

      {lastExportSummary && (
        <div className="bg-white border border-teal-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Output created: <span className="font-mono">{lastExportSummary.filename}</span>
              </div>
              <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                {lastExportSummary.totalTickets.toLocaleString()} slips ·{' '}
                {lastExportSummary.totalPages.toLocaleString()} pages ·{' '}
                {lastExportSummary.totalFiles} file(s)
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onRedownloadLast}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Again
          </button>
        </div>
      )}
    </div>
  );
}
