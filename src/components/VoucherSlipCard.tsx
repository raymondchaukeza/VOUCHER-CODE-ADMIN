import type { TemplateConfig, VoucherRoll, VoucherTicket } from '../types/voucher';
import { formatVoucherSerial } from '../utils/csvParser';

interface VoucherSlipCardProps {
  ticket: VoucherTicket;
  roll?: VoucherRoll;
  config: TemplateConfig;
  compact?: boolean;
}

export function VoucherSlipCard({
  ticket,
  roll,
  config,
  compact = false,
}: VoucherSlipCardProps) {
  const serial = formatVoucherSerial(ticket, {
    useRollAsPrefix: config.useRollAsPrefix,
    prefixOverride: config.prefixOverride,
    rollDisplayPrefix: roll?.displayPrefix,
  });

  const planText = (roll?.planText || config.planText || '').toUpperCase();
  const brandTitle = (config.brandTitle || 'NATIONAL INTERNET TERMINAL').toUpperCase();
  const voucherLabel = (config.voucherLabel || 'WI-FI VOUCHER').toUpperCase();
  const footerText = config.footerInstruction || 'Enter code on the hotspot login page.';
  const isThermal = config.layoutPreset === 'receipt-80mm';

  return (
    <article
      data-testid="voucher-slip-card"
      className={`bg-white flex flex-col items-center justify-between text-center select-all ${
        config.showCutMarks
          ? 'border border-dashed border-[#8ea4aa]'
          : 'border border-slate-200'
      } ${isThermal ? 'rounded-md px-4 py-5' : 'rounded-lg'} ${
        compact ? 'px-2.5 py-2.5 gap-1' : isThermal ? 'gap-2.5' : 'px-2.5 py-2.5 gap-1.5'
      }`}
    >
      <div className="w-full space-y-0.5">
        <div
          className={`font-display font-bold tracking-tight text-slate-900 leading-tight truncate ${
            isThermal ? 'text-sm' : 'text-[10.5px] sm:text-[11px]'
          }`}
          title={brandTitle}
        >
          {brandTitle}
        </div>
        <div
          className={`font-semibold leading-tight tabular-nums truncate ${
            isThermal ? 'text-xs' : 'text-[9.5px] sm:text-[10px]'
          }`}
          style={{ color: config.accentColor }}
        >
          {voucherLabel} | {serial}
        </div>
        {planText && (
          <div
            className={`font-bold tracking-wide leading-tight truncate ${
              isThermal ? 'text-[11px]' : 'text-[8px] sm:text-[8.5px]'
            }`}
            style={{ color: config.accentColor }}
          >
            {planText}
          </div>
        )}
      </div>

      <div
        className={`w-full rounded bg-slate-100 border border-slate-200/80 flex items-center justify-center ${
          isThermal ? 'py-2.5 px-3' : 'py-1.5 px-2'
        }`}
      >
        <span
          className={`font-mono font-semibold text-slate-900 tracking-wide tabular-nums break-all leading-none ${
            isThermal
              ? 'text-base'
              : ticket.code.length > 16
              ? 'text-[10px]'
              : 'text-[12px] sm:text-[13px]'
          }`}
        >
          {ticket.code}
        </span>
      </div>

      <p
        className={`text-slate-700 leading-tight truncate w-full ${
          isThermal ? 'text-[11px]' : 'text-[8.5px] sm:text-[9px]'
        }`}
      >
        {footerText}
      </p>
    </article>
  );
}
