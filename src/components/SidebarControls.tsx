import React, { useRef } from 'react';
import { Upload, Trash2, Check } from 'lucide-react';
import type {
  LayoutPresetId,
  OrientationId,
  PageSizeId,
  TemplateConfig,
  VoucherRoll,
} from '../types/voucher';
import { LAYOUT_PRESETS } from '../utils/csvParser';

interface SidebarControlsProps {
  rolls: VoucherRoll[];
  selectedRollId: string;
  onSelectRoll: (rollId: string) => void;
  onUploadFiles: (files: FileList) => void;
  onRemoveRoll: (rollId: string) => void;
  onUpdateRollMeta: (rollId: string, patch: Partial<Pick<VoucherRoll, 'displayPrefix' | 'planText'>>) => void;
  config: TemplateConfig;
  onChangeConfig: (patch: Partial<TemplateConfig>) => void;
  uploadError: string | null;
}

const ACCENT_SWATCHES = [
  { label: 'Terminal Teal', hex: '#0d9488' },
  { label: 'Deep Cyan', hex: '#0e7490' },
  { label: 'Cobalt Blue', hex: '#1d4ed8' },
  { label: 'Graphite', hex: '#334155' },
];

export function SidebarControls({
  rolls,
  selectedRollId,
  onSelectRoll,
  onUploadFiles,
  onRemoveRoll,
  onUpdateRollMeta,
  config,
  onChangeConfig,
  uploadError,
}: SidebarControlsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadFiles(e.target.files);
      e.target.value = '';
    }
  };

  const activeRoll = rolls.find((r) => r.id === selectedRollId);

  return (
    <aside
      aria-label="Voucher configuration controls"
      className="no-print w-full lg:w-80 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col divide-y divide-slate-200"
    >
      {/* Section 1: CSV Rolls */}
      <section className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            CSV Ticket Rolls
          </h2>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Add CSV
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt,text/csv"
            multiple
            aria-label="Upload voucher CSV files"
            className="sr-only"
            onChange={handleFileChange}
          />
        </div>

        {uploadError && (
          <div
            role="alert"
            className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md"
          >
            {uploadError}
          </div>
        )}

        <div className="space-y-1.5" role="radiogroup" aria-label="Active voucher roll">
          {rolls.length > 1 && (
            <button
              type="button"
              onClick={() => onSelectRoll('all')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-left text-xs transition-colors cursor-pointer ${
                selectedRollId === 'all'
                  ? 'bg-slate-900 text-white font-medium'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="truncate">All Loaded Rolls ({rolls.length})</span>
              <span className="tabular-nums opacity-80 shrink-0">
                {rolls.reduce((sum, r) => sum + r.totalTickets, 0).toLocaleString()} slips
              </span>
            </button>
          )}

          {rolls.map((roll) => {
            const isSelected = selectedRollId === roll.id;
            return (
              <div
                key={roll.id}
                className={`flex items-center gap-2 rounded-md transition-colors ${
                  isSelected
                    ? 'bg-teal-50/80 ring-1 ring-teal-600/30'
                    : 'bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectRoll(roll.id)}
                  className="flex-1 min-w-0 px-3 py-2 text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-semibold truncate ${
                        isSelected ? 'text-teal-950' : 'text-slate-800'
                      }`}
                    >
                      {roll.name}
                    </span>
                    <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                      {roll.totalTickets.toLocaleString()} codes
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {roll.filename}
                    {roll.rollBits ? ` · ${roll.rollBits}-bit` : ''}
                  </div>
                </button>
                {roll.sourceType === 'uploaded' && (
                  <button
                    type="button"
                    aria-label={`Remove ${roll.name}`}
                    onClick={() => onRemoveRoll(roll.id)}
                    className="p-2 mr-1 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {activeRoll && (
          <div className="pt-2 space-y-2.5 border-t border-slate-100">
            <div className="grid grid-cols-[84px_1fr] gap-2">
              <div>
                <label
                  htmlFor="roll-prefix-input"
                  className="block text-[11px] font-medium text-slate-600 mb-1"
                >
                  Roll Prefix
                </label>
                <input
                  id="roll-prefix-input"
                  type="text"
                  value={activeRoll.displayPrefix}
                  onChange={(e) =>
                    onUpdateRollMeta(activeRoll.id, { displayPrefix: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label
                  htmlFor="roll-plan-input"
                  className="block text-[11px] font-medium text-slate-600 mb-1"
                >
                  Roll Plan Text
                </label>
                <input
                  id="roll-plan-input"
                  type="text"
                  value={activeRoll.planText}
                  onChange={(e) =>
                    onUpdateRollMeta(activeRoll.id, { planText: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Slip Template */}
      <section className="p-5 space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Slip Copy &amp; Branding
        </h2>

        <div className="space-y-2.5">
          <div>
            <label
              htmlFor="brand-title-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Header Title
            </label>
            <input
              id="brand-title-input"
              type="text"
              value={config.brandTitle}
              onChange={(e) => onChangeConfig({ brandTitle: e.target.value })}
              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="voucher-label-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Slip Type
              </label>
              <input
                id="voucher-label-input"
                type="text"
                value={config.voucherLabel}
                onChange={(e) => onChangeConfig({ voucherLabel: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label
                htmlFor="serial-mode-select"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Serial Prefix
              </label>
              <select
                id="serial-mode-select"
                value={config.useRollAsPrefix ? 'roll' : 'custom'}
                onChange={(e) =>
                  onChangeConfig({ useRollAsPrefix: e.target.value === 'roll' })
                }
                className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="roll">Use Roll #</option>
                <option value="custom">Fixed Prefix</option>
              </select>
            </div>
          </div>

          {!config.useRollAsPrefix && (
            <div>
              <label
                htmlFor="custom-prefix-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Fixed Serial Prefix (e.g. 996)
              </label>
              <input
                id="custom-prefix-input"
                type="text"
                value={config.prefixOverride}
                onChange={(e) => onChangeConfig({ prefixOverride: e.target.value })}
                className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          )}

          {selectedRollId === 'all' && (
            <div>
              <label
                htmlFor="default-plan-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Default Plan Label
              </label>
              <input
                id="default-plan-input"
                type="text"
                value={config.planText}
                onChange={(e) => onChangeConfig({ planText: e.target.value })}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="footer-instruction-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Footer Instruction
            </label>
            <input
              id="footer-instruction-input"
              type="text"
              value={config.footerInstruction}
              onChange={(e) => onChangeConfig({ footerInstruction: e.target.value })}
              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Accent Color
            </span>
            <div className="flex items-center gap-2">
              {ACCENT_SWATCHES.map((swatch) => {
                const active = config.accentColor.toLowerCase() === swatch.hex;
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    aria-label={`Use ${swatch.label} accent`}
                    onClick={() => onChangeConfig({ accentColor: swatch.hex })}
                    className={`w-7 h-7 rounded-md flex items-center justify-center transition-transform cursor-pointer ${
                      active ? 'ring-2 ring-offset-2 ring-slate-900 scale-105' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {active && <Check className="w-3.5 h-3.5 text-white" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Sheet & Print Geometry */}
      <section className="p-5 space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Page &amp; Cut Layout
        </h2>

        <div className="space-y-2.5">
          <div>
            <label
              htmlFor="layout-preset-select"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Slip Layout Preset
            </label>
            <select
              id="layout-preset-select"
              value={config.layoutPreset}
              onChange={(e) => {
                const nextPreset = e.target.value as LayoutPresetId;
                const spec = LAYOUT_PRESETS[nextPreset];
                onChangeConfig({
                  layoutPreset: nextPreset,
                  orientation: spec.defaultOrientation,
                });
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {Object.values(LAYOUT_PRESETS).map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-slate-500">
              {LAYOUT_PRESETS[config.layoutPreset].description}
            </p>
          </div>

          {!LAYOUT_PRESETS[config.layoutPreset].isThermalReceipt && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="page-size-select"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Paper Size
                </label>
                <select
                  id="page-size-select"
                  value={config.pageSize}
                  onChange={(e) =>
                    onChangeConfig({ pageSize: e.target.value as PageSizeId })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="a4">A4 Sheet</option>
                  <option value="letter">US Letter</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="orientation-select"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Orientation
                </label>
                <select
                  id="orientation-select"
                  value={config.orientation}
                  onChange={(e) =>
                    onChangeConfig({ orientation: e.target.value as OrientationId })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="landscape">Landscape</option>
                  <option value="portrait">Portrait</option>
                </select>
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={config.showCutMarks}
              onChange={(e) => onChangeConfig({ showCutMarks: e.target.checked })}
              className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
            />
            <span className="text-xs text-slate-700">Dashed cut borders</span>
          </label>
        </div>
      </section>
    </aside>
  );
}
