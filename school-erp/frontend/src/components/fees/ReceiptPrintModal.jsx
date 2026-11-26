import React from 'react';
import { Printer, X, GraduationCap } from 'lucide-react';
import Button from '../common/Button';
import { formatINR } from './FeeStatusBadge';

export default function ReceiptPrintModal({ isOpen, onClose, receipt }) {
  if (!isOpen || !receipt) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-[#E2E8F0] my-8 overflow-hidden print:m-0 print:border-none print:shadow-none">
        {/* Toolbar hidden on print */}
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between print:hidden">
          <span className="text-xs font-bold uppercase tracking-wider text-[#17365D]">
            Official Fee Payment Receipt
          </span>
          <div className="flex items-center gap-2">
            <Button variant="primary" size="sm" icon={Printer} onClick={() => window.print()}>
              Print A4 Receipt
            </Button>
            <button type="button" onClick={onClose} className="p-1 rounded text-[#94A3B8] hover:text-[#1E293B]">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable A4 Receipt Body */}
        <div className="p-8 text-[#1E293B] space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between pb-5 border-b-2 border-[#17365D]">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#17365D] text-white flex items-center justify-center">
                <GraduationCap className="w-7 h-7" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[#17365D] uppercase">{receipt.school_name}</h1>
                <p className="text-xs text-[#64748B]">Official Fee Collection Receipt • Academic Year {receipt.academic_year}</p>
              </div>
            </div>
            <div className="text-right text-xs">
              <div className="font-mono font-bold text-sm text-[#17365D]">{receipt.receipt_number}</div>
              <div className="text-[#64748B]">Date: {receipt.payment_date}</div>
              {receipt.is_reversed && (
                <span className="inline-block mt-1 px-2 py-0.5 bg-red-100 text-[#DC2626] font-bold rounded">
                  REVERSED
                </span>
              )}
            </div>
          </div>

          {/* Student & Invoice Info */}
          <div className="grid grid-cols-2 gap-4 bg-[#F8FAFC] p-4 rounded-xl border border-[#E2E8F0] text-xs">
            <div className="space-y-1">
              <div><span className="text-[#64748B]">Student Name:</span> <strong className="text-[#1E293B]">{receipt.student_name}</strong></div>
              <div><span className="text-[#64748B]">Admission No:</span> <strong className="font-mono text-[#17365D]">{receipt.admission_number}</strong></div>
              <div><span className="text-[#64748B]">Class & Section:</span> <strong>{receipt.class_section}</strong></div>
            </div>
            <div className="space-y-1">
              <div><span className="text-[#64748B]">Invoice Number:</span> <strong className="font-mono">{receipt.invoice_number}</strong></div>
              <div><span className="text-[#64748B]">Payment Method:</span> <strong>{receipt.payment_method}</strong></div>
              <div><span className="text-[#64748B]">Reference No:</span> <strong className="font-mono">{receipt.transaction_reference}</strong></div>
            </div>
          </div>

          {/* Breakdown Table */}
          <table className="w-full text-left border-collapse text-xs border border-[#CBD5E1]">
            <thead>
              <tr className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#17365D] font-bold">
                <th className="py-2.5 px-3">Fee Description</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Period</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD5E1]">
              <tr>
                <td className="py-2.5 px-3 font-semibold">{receipt.fee_name}</td>
                <td className="py-2.5 px-3">{receipt.fee_category}</td>
                <td className="py-2.5 px-3">{receipt.billing_period}</td>
                <td className="py-2.5 px-3 text-right font-mono">{formatINR(receipt.original_amount)}</td>
              </tr>
              {Number(receipt.discount) > 0 && (
                <tr>
                  <td colSpan={3} className="py-2 px-3 text-[#16A34A] font-medium">Concession / Scholarship Applied</td>
                  <td className="py-2 px-3 text-right font-mono text-[#16A34A]">- {formatINR(receipt.discount)}</td>
                </tr>
              )}
              {Number(receipt.late_fee) > 0 && (
                <tr>
                  <td colSpan={3} className="py-2 px-3 text-[#DC2626] font-medium">Late Fee</td>
                  <td className="py-2 px-3 text-right font-mono text-[#DC2626]">+ {formatINR(receipt.late_fee)}</td>
                </tr>
              )}
              <tr className="bg-[#F8FAFC] font-bold">
                <td colSpan={3} className="py-2.5 px-3">Amount Received (This Receipt)</td>
                <td className="py-2.5 px-3 text-right font-mono text-sm text-[#16A34A]">{formatINR(receipt.amount_received)}</td>
              </tr>
              <tr className="font-bold">
                <td colSpan={3} className="py-2.5 px-3">Remaining Invoice Balance</td>
                <td className="py-2.5 px-3 text-right font-mono text-[#17365D]">{formatINR(receipt.remaining_balance)}</td>
              </tr>
            </tbody>
          </table>

          {receipt.notes && (
            <div className="text-xs text-[#64748B] bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0]">
              <strong>Notes:</strong> {receipt.notes}
            </div>
          )}

          {/* Signatures */}
          <div className="pt-10 flex items-center justify-between text-xs font-semibold text-[#1E293B]">
            <div>
              <div className="text-[#64748B] font-normal mb-1">Recorded by: {receipt.recorded_by}</div>
              <div className="w-44 border-b border-black mb-1 pt-4" />
              <span>Accounts Officer</span>
            </div>
            <div className="text-right">
              <div className="w-44 border-b border-black mb-1 pt-8" />
              <span>Authorized Signatory / Principal</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
