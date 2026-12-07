import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Package,
  Printer,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { PackageExportView } from './components/PackageExportView';
import { SampleReferenceView } from './components/SampleReferenceView';
import { SidebarControls } from './components/SidebarControls';
import { TicketLedgerView } from './components/TicketLedgerView';
import { VoucherSlipCard } from './components/VoucherSlipCard';
import type {
  PackageOptions,
  TemplateConfig,
  VoucherRoll,
  VoucherTicket,
} from './types/voucher';
import {
  LAYOUT_PRESETS,
  filterTickets,
  paginateTickets,
  parseVoucherCsv,
} from './utils/csvParser';
import {
  buildPdfDocument,
  generateExportArtifact,
  type GeneratedArtifact,
} from './utils/pdfGenerator';

type ActiveTab = 'preview' | 'ledger' | 'package' | 'reference';

const BUILTIN_CSV_SOURCES = [
  {
    id: 'builtin-roll-30',
    url: './assets/aistudio/vouchers_interza_roll30_d40945bd.csv',
    filename: 'vouchers_interza_roll30_d40945bd.csv',
    defaultPlanText: 'R2.00 · 30 MINUTES ACCESS',
  },
  {
    id: 'builtin-roll-31',
    url: './assets/aistudio/vouchers_interza_roll31_c07ce365.csv',
    filename: 'vouchers_interza_roll31_c07ce365.csv',
    defaultPlanText: 'R2.00 · 30 MINUTES ACCESS',
  },
];

const INITIAL_CONFIG: TemplateConfig = {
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

const INITIAL_PACKAGE_OPTIONS: PackageOptions = {
  mode: 'single-pdf',
  bookletSize: 100,
  rangeStart: 1,
  rangeEnd: 1000,
  includeManifest: true,
};

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('preview');
  const [rolls, setRolls] = useState<VoucherRoll[]>([]);
  const [selectedRollId, setSelectedRollId] = useState<string>('builtin-roll-30');
  const [isLoadingRolls, setIsLoadingRolls] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [config, setConfig] = useState<TemplateConfig>(INITIAL_CONFIG);
  const [packageOptions, setPackageOptions] = useState<PackageOptions>(
    INITIAL_PACKAGE_OPTIONS
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [rangeStart, setRangeStart] = useState<number>(1);
  const [rangeEnd, setRangeEnd] = useState<number>(1000);
  const [sheetPage, setSheetPage] = useState<number>(0);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [progressLabel, setProgressLabel] = useState<string>('');
  const [lastArtifact, setLastArtifact] = useState<GeneratedArtifact | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    async function loadBuiltins() {
      setIsLoadingRolls(true);
      setLoadError(null);
      try {
        const parsed: VoucherRoll[] = [];
        for (const source of BUILTIN_CSV_SOURCES) {
          const response = await fetch(source.url);
          if (!response.ok) {
            throw new Error(`Could not load ${source.filename}`);
          }
          const text = await response.text();
          parsed.push(
            parseVoucherCsv(text, {
              id: source.id,
              filename: source.filename,
              sourceType: 'builtin',
              defaultPlanText: source.defaultPlanText,
            })
          );
        }
        if (!cancelled) {
          setRolls(parsed);
          if (parsed[0]) {
            setSelectedRollId(parsed[0].id);
            setRangeEnd(Math.max(1000, ...parsed.map((r) => r.totalTickets)));
          }
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Failed to load CSV voucher rolls.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingRolls(false);
        }
      }
    }
    loadBuiltins();
    return () => {
      cancelled = true;
    };
  }, []);

  const rollMap = useMemo(() => new Map(rolls.map((r) => [r.id, r])), [rolls]);

  const activeTickets = useMemo(() => {
    if (selectedRollId === 'all') {
      return rolls.flatMap((r) => r.tickets);
    }
    const found = rolls.find((r) => r.id === selectedRollId);
    return found ? found.tickets : [];
  }, [rolls, selectedRollId]);

  const filteredTickets = useMemo(
    () =>
      filterTickets(activeTickets, {
        searchQuery,
        rangeStart,
        rangeEnd,
      }),
    [activeTickets, searchQuery, rangeStart, rangeEnd]
  );

  const preset = LAYOUT_PRESETS[config.layoutPreset];
  const slipsPerPage = preset.columns * preset.rows;

  const { items: pageItems, totalPages, currentPage } = useMemo(
    () => paginateTickets(filteredTickets, sheetPage, slipsPerPage),
    [filteredTickets, sheetPage, slipsPerPage]
  );

  const handleUploadFiles = async (fileList: FileList) => {
    setUploadError(null);
    const nextRolls: VoucherRoll[] = [];
    try {
      for (const file of Array.from(fileList)) {
        const text = await file.text();
        const parsed = parseVoucherCsv(text, {
          id: `uploaded-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          filename: file.name,
          sourceType: 'uploaded',
          defaultPlanText: config.planText,
        });
        nextRolls.push(parsed);
      }
      setRolls((prev) => [...prev, ...nextRolls]);
      if (nextRolls[0]) {
        setSelectedRollId(nextRolls[0].id);
        setRangeStart(1);
        setRangeEnd(Math.max(rangeEnd, ...nextRolls.map((r) => r.totalTickets)));
        setSheetPage(0);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Invalid CSV file format.'
      );
    }
  };

  const handleRemoveRoll = (rollId: string) => {
    setRolls((prev) => {
      const remaining = prev.filter((r) => r.id !== rollId);
      if (selectedRollId === rollId) {
        setSelectedRollId(remaining[0]?.id ?? 'all');
      }
      return remaining;
    });
  };

  const handleUpdateRollMeta = (
    rollId: string,
    patch: Partial<Pick<VoucherRoll, 'displayPrefix' | 'planText'>>
  ) => {
    setRolls((prev) =>
      prev.map((r) => (r.id === rollId ? { ...r, ...patch } : r))
    );
  };

  const handleQuickExportPdf = async () => {
    if (filteredTickets.length === 0 || isGenerating) return;
    setIsGenerating(true);
    setProgressPercent(15);
    setProgressLabel('Building PDF output...');
    setExportNotice(null);
    try {
      // Yield frame so loading UI renders cleanly
      await new Promise((resolve) => setTimeout(resolve, 20));
      const artifact = await generateExportArtifact(
        filteredTickets,
        rolls,
        config,
        { ...packageOptions, mode: 'single-pdf' },
        (pct, label) => {
          setProgressPercent(pct);
          setProgressLabel(label);
        }
      );
      setLastArtifact(artifact);
      triggerBlobDownload(artifact.blob, artifact.filename);
      setExportNotice(
        `Exported ${artifact.filename} (${artifact.totalTickets.toLocaleString()} slips, ${artifact.totalPages} pages)`
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePackageGenerate = async () => {
    if (filteredTickets.length === 0 || isGenerating) return;
    setIsGenerating(true);
    setProgressPercent(5);
    setProgressLabel('Preparing package...');
    setExportNotice(null);
    try {
      await new Promise((resolve) => setTimeout(resolve, 20));
      const artifact = await generateExportArtifact(
        filteredTickets,
        rolls,
        config,
        packageOptions,
        (pct, label) => {
          setProgressPercent(pct);
          setProgressLabel(label);
        }
      );
      setLastArtifact(artifact);
      triggerBlobDownload(artifact.blob, artifact.filename);
      setExportNotice(
        `Packaged ${artifact.filename} (${artifact.totalTickets.toLocaleString()} slips)`
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportSingleTicket = (ticket: VoucherTicket) => {
    const doc = buildPdfDocument([ticket], rolls, {
      ...config,
      layoutPreset: 'receipt-80mm',
    });
    doc.save(`voucher_${ticket.rollNumber}_${ticket.formattedTicketNumber}.pdf`);
  };

  const gridColsClass =
    config.layoutPreset === 'grid-5x5'
      ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5'
      : config.layoutPreset === 'grid-4x6'
      ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
      : config.layoutPreset === 'grid-3x7'
      ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
      : 'grid-cols-1 max-w-xs mx-auto';

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'preview', label: 'Slip Preview' },
    { id: 'ledger', label: 'Ticket Ledger' },
    { id: 'package', label: 'Package & Export' },
    { id: 'reference', label: 'Sample Reference' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      {/* Top Bar Contract: Brand wordmark — 4 single-line nav links — 1 primary CTA */}
      <header className="no-print sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('preview');
          }}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          VoucherPrint Studio
        </a>

        <nav
          aria-label="Primary workspace navigation"
          className="hidden md:flex items-center gap-6"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  active
                    ? 'text-teal-700 border-teal-600'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            disabled={isGenerating || filteredTickets.length === 0}
            onClick={handleQuickExportPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
            {isGenerating ? 'Exporting...' : 'Export PDF'}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Strip */}
      <nav
        aria-label="Mobile navigation"
        className="no-print md:hidden bg-white border-b border-slate-200 px-2.5 py-2 flex items-center justify-between gap-1"
      >
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`px-2 py-1.5 text-[11px] font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-teal-50 text-teal-800'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Mobile Sidebar Collapsible Toggle */}
      <div className="no-print lg:hidden bg-white border-b border-slate-200 px-4 py-2.5">
        <button
          type="button"
          aria-expanded={mobileFiltersOpen}
          onClick={() => setMobileFiltersOpen((prev) => !prev)}
          className="w-full flex items-center justify-between text-xs font-semibold text-slate-800 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
            Configure Rolls &amp; Slip Template
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 transition-transform ${
              mobileFiltersOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Workspace Body */}
      <div className="flex-1 flex flex-col lg:flex-row">
        <div className={mobileFiltersOpen ? 'block' : 'hidden lg:block'}>
          <SidebarControls
            rolls={rolls}
            selectedRollId={selectedRollId}
            onSelectRoll={(id) => {
              setSelectedRollId(id);
              setSheetPage(0);
            }}
            onUploadFiles={handleUploadFiles}
            onRemoveRoll={handleRemoveRoll}
            onUpdateRollMeta={handleUpdateRollMeta}
            config={config}
            onChangeConfig={(patch) => {
              setConfig((prev) => ({ ...prev, ...patch }));
              setSheetPage(0);
            }}
            uploadError={uploadError}
          />
        </div>

        <main className="flex-1 min-w-0 p-4 sm:p-6 space-y-4">
          {exportNotice && (
            <div
              role="status"
              className="no-print bg-white border border-teal-200 rounded-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-800"
            >
              <span>{exportNotice}</span>
              {lastArtifact && (
                <button
                  type="button"
                  onClick={() =>
                    triggerBlobDownload(lastArtifact.blob, lastArtifact.filename)
                  }
                  className="font-semibold text-teal-700 hover:text-teal-900 underline cursor-pointer"
                >
                  Download again
                </button>
              )}
            </div>
          )}

          {/* Filter & Range Toolbar (shared across Preview and Ledger) */}
          {(activeTab === 'preview' || activeTab === 'ledger') && (
            <div className="no-print bg-white border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Search voucher code or serial"
                    placeholder="Search code or #0001..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSheetPage(0);
                    }}
                    className="pl-8 pr-3 py-1.5 w-48 sm:w-56 text-xs bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600 focus:bg-white"
                  />
                </div>

                <div className="flex items-center gap-1.5 text-xs">
                  <label htmlFor="range-start-input" className="text-slate-500">
                    Range
                  </label>
                  <input
                    id="range-start-input"
                    type="number"
                    min={1}
                    max={10000}
                    value={rangeStart}
                    onChange={(e) => {
                      setRangeStart(Math.max(1, Number(e.target.value) || 1));
                      setSheetPage(0);
                    }}
                    className="w-16 px-2 py-1.5 text-xs font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <span className="text-slate-400">to</span>
                  <input
                    id="range-end-input"
                    aria-label="Range end ticket number"
                    type="number"
                    min={1}
                    max={10000}
                    value={rangeEnd}
                    onChange={(e) => {
                      setRangeEnd(Math.max(1, Number(e.target.value) || 1));
                      setSheetPage(0);
                    }}
                    className="w-16 px-2 py-1.5 text-xs font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div className="hidden sm:flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                  {[
                    { label: '1–25', start: 1, end: 25 },
                    { label: '1–100', start: 1, end: 100 },
                    { label: 'All', start: 1, end: 1000 },
                  ].map((quick) => {
                    const isMatch =
                      rangeStart === quick.start && rangeEnd === quick.end;
                    return (
                      <button
                        key={quick.label}
                        type="button"
                        onClick={() => {
                          setRangeStart(quick.start);
                          setRangeEnd(quick.end);
                          setSheetPage(0);
                        }}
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

              <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
                <span>
                  <strong className="font-semibold text-slate-900">
                    {filteredTickets.length.toLocaleString()}
                  </strong>{' '}
                  slips
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>{totalPages} PDF pages</span>
              </div>
            </div>
          )}

          {/* Loading / Error State */}
          {isLoadingRolls ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 space-y-4">
              <div className="h-5 w-48 bg-slate-200 rounded animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-28 bg-slate-100 border border-dashed border-slate-200 rounded-lg animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="bg-white border border-red-200 rounded-lg p-8 text-center space-y-2"
            >
              <p className="text-sm font-semibold text-red-700">{loadError}</p>
              <p className="text-xs text-slate-600">
                Upload a voucher CSV file using the Add CSV button in the sidebar.
              </p>
            </div>
          ) : activeTab === 'preview' ? (
            <div className="space-y-4">
              {/* Sheet Pagination & Print Actions */}
              <div className="no-print flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous sheet page"
                    disabled={currentPage === 0}
                    onClick={() => setSheetPage(Math.max(0, currentPage - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    Prev
                  </button>
                  <span className="text-xs font-medium text-slate-700 tabular-nums px-1.5">
                    Sheet {currentPage + 1} of {totalPages}
                  </span>
                  <button
                    type="button"
                    aria-label="Next sheet page"
                    disabled={currentPage >= totalPages - 1}
                    onClick={() =>
                      setSheetPage(Math.min(totalPages - 1, currentPage + 1))
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    Print View
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('package')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Package className="w-3.5 h-3.5" aria-hidden="true" />
                    Package ZIP / Booklets
                  </button>
                </div>
              </div>

              {/* Printable Sheet Surface */}
              {pageItems.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-800">
                    No voucher slips match this filter
                  </p>
                  <p className="text-xs text-slate-500">
                    Clear your search text or reset the ticket range to view slips.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setRangeStart(1);
                      setRangeEnd(1000);
                    }}
                    className="mt-2 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div
                  data-testid="voucher-sheet"
                  data-layout={config.layoutPreset}
                  className="print-only-sheet bg-white border border-slate-200 rounded-lg p-4 sm:p-6 shadow-xs"
                >
                  <div className={`grid gap-2.5 sm:gap-3 ${gridColsClass}`}>
                    {pageItems.map((ticket) => (
                      <VoucherSlipCard
                        key={ticket.id}
                        ticket={ticket}
                        roll={rollMap.get(ticket.rollId)}
                        config={config}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : activeTab === 'ledger' ? (
            <TicketLedgerView
              tickets={filteredTickets}
              rolls={rolls}
              config={config}
              onExportSingleTicket={handleExportSingleTicket}
            />
          ) : activeTab === 'package' ? (
            <PackageExportView
              rolls={rolls}
              filteredTickets={filteredTickets}
              rangeStart={rangeStart}
              rangeEnd={rangeEnd}
              onChangeRange={(start, end) => {
                setRangeStart(start);
                setRangeEnd(end);
                setSheetPage(0);
              }}
              config={config}
              packageOptions={packageOptions}
              onChangePackageOptions={(patch) =>
                setPackageOptions((prev) => ({ ...prev, ...patch }))
              }
              onGeneratePackage={handlePackageGenerate}
              isGenerating={isGenerating}
              progressPercent={progressPercent}
              progressLabel={progressLabel}
              lastExportSummary={lastArtifact}
              onRedownloadLast={() => {
                if (lastArtifact) {
                  triggerBlobDownload(lastArtifact.blob, lastArtifact.filename);
                }
              }}
            />
          ) : (
            <SampleReferenceView
              sampleTicket={filteredTickets[0] ?? rolls[0]?.tickets[0]}
              sampleRoll={
                filteredTickets[0]
                  ? rollMap.get(filteredTickets[0].rollId)
                  : rolls[0]
              }
              config={config}
            />
          )}
        </main>
      </div>
    </div>
  );
}
