import { useState } from 'react';
import { Copy, Check, FileDown } from 'lucide-react';
import type { TemplateConfig, VoucherRoll, VoucherTicket } from '../types/voucher';
import { formatVoucherSerial, paginateTickets } from '../utils/csvParser';

interface TicketLedgerViewProps {
  tickets: VoucherTicket[];
  rolls: VoucherRoll[];
  config: TemplateConfig;
  onExportSingleTicket: (ticket: VoucherTicket) => void;
}

export function TicketLedgerView({
  tickets,
  rolls,
  config,
  onExportSingleTicket,
}: TicketLedgerViewProps) {
  const [ledgerPage, setLedgerPage] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const rollMap = new Map(rolls.map((r) => [r.id, r]));

  const perPage = 50;
  const { items, totalPages, currentPage } = paginateTickets(tickets, ledgerPage, perPage);

  const handleCopy = async (ticket: VoucherTicket) => {
    try {
      await navigator.clipboard.writeText(ticket.code);
      setCopiedId(ticket.id);
      setTimeout(() => setCopiedId((prev) => (prev === ticket.id ? null : prev)), 1600);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  if (tickets.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
        <p className="text-sm font-medium text-slate-800">No matching voucher tickets</p>
        <p className="mt-1 text-xs text-slate-500">
          Adjust your search query or ticket range filter to view voucher codes.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Ticket Ledger</h2>
          <p className="text-xs text-slate-500 tabular-nums">
            Showing {currentPage * perPage + 1}–
            {Math.min((currentPage + 1) * perPage, tickets.length)} of{' '}
            {tickets.length.toLocaleString()} tickets
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage === 0}
            onClick={() => setLedgerPage(Math.max(0, currentPage - 1))}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            Previous
          </button>
          <span className="text-xs text-slate-600 tabular-nums px-2">
            Page {currentPage + 1} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages - 1}
            onClick={() => setLedgerPage(Math.min(totalPages - 1, currentPage + 1))}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            Next
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-2.5 px-4">Serial</th>
              <th className="py-2.5 px-4">Roll</th>
              <th className="py-2.5 px-4 text-right">Ticket #</th>
              <th className="py-2.5 px-4">Voucher Code</th>
              <th className="py-2.5 px-4">Plan</th>
              <th className="py-2.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {items.map((ticket) => {
              const roll = rollMap.get(ticket.rollId);
              const serial = formatVoucherSerial(ticket, {
                useRollAsPrefix: config.useRollAsPrefix,
                prefixOverride: config.prefixOverride,
                rollDisplayPrefix: roll?.displayPrefix,
              });
              const isCopied = copiedId === ticket.id;

              return (
                <tr key={ticket.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-4 font-mono font-medium text-teal-800 tabular-nums">
                    {serial}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{roll?.name ?? `Roll ${ticket.rollNumber}`}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-600 tabular-nums">
                    {ticket.ticketNumber}
                  </td>
                  <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                    {ticket.code}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 truncate max-w-[220px]">
                    {roll?.planText || config.planText}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(ticket)}
                        aria-label={`Copy code ${ticket.code}`}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3 text-teal-700" aria-hidden="true" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" aria-hidden="true" />
                            Copy
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onExportSingleTicket(ticket)}
                        aria-label={`Download PDF slip for ${serial}`}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <FileDown className="w-3 h-3" aria-hidden="true" />
                        Slip PDF
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
