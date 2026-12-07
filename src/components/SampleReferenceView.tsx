import type { TemplateConfig, VoucherRoll, VoucherTicket } from '../types/voucher';
import { VoucherSlipCard } from './VoucherSlipCard';

interface SampleReferenceViewProps {
  sampleTicket?: VoucherTicket;
  sampleRoll?: VoucherRoll;
  config: TemplateConfig;
}

export function SampleReferenceView({
  sampleTicket,
  sampleRoll,
  config,
}: SampleReferenceViewProps) {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div>
          <h2 className="text-lg font-display font-bold text-slate-900">
            Reference Sample Comparison
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Side-by-side comparison between the provided 5 × 5 voucher sheet sample and live slips generated from your loaded CSV ticket data.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-2">
            <div className="text-xs font-medium text-slate-500">
              Provided Sample Reference Sheet (5 × 5 Cut Grid)
            </div>
            <div className="border border-slate-200 rounded-md overflow-hidden bg-white p-2">
              <img
                src="./assets/aistudio/image_a508bc12.png"
                alt="Sample 5x5 Wi-Fi voucher cut sheet reference"
                referrerPolicy="no-referrer"
                className="w-full h-auto rounded object-contain"
              />
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="text-xs font-medium text-slate-500">
              Live CSV-Generated Slip Preview
            </div>
            {sampleTicket ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3">
                <VoucherSlipCard
                  ticket={sampleTicket}
                  roll={sampleRoll}
                  config={config}
                />
                <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-200 tabular-nums">
                  <div>
                    Source Roll: <span className="font-medium text-slate-900">{sampleRoll?.name}</span>
                  </div>
                  <div>
                    Ticket Index: <span className="font-mono text-slate-900">#{sampleTicket.formattedTicketNumber}</span>
                  </div>
                  <div>
                    CSV Code: <span className="font-mono text-slate-900">{sampleTicket.code}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-500">
                Load a CSV roll to inspect a live voucher slip.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
