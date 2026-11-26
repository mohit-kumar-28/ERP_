import React, { useState, useEffect } from 'react';
import { CreditCard, IndianRupee, CheckCircle2, AlertCircle, Receipt, Users } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import DataTable from '../../components/common/DataTable';
import FeeStatusBadge, { formatINR } from '../../components/fees/FeeStatusBadge';
import ReceiptPrintModal from '../../components/fees/ReceiptPrintModal';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import LoadingState from '../../components/dashboard/LoadingState';
import { feeService } from '../../services/feeService';
import { dashboardService } from '../../services/dashboardService';
import { formatIndianDate } from '../../components/homework/DeadlineIndicator';
import { useAuth } from '../../context/AuthContext';

export default function StudentParentFees() {
  const { user } = useAuth();
  const isParent = user?.role === 'PARENT';

  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [receiptData, setReceiptData] = useState(null);

  useEffect(() => {
    if (isParent) {
      dashboardService
        .getParentChildren()
        .then((res) => {
          const list = res.children || res;
          setChildren(list);
          if (list.length > 0) setSelectedChildId(list[0].id || list[0].student_id);
        })
        .catch(() => {});
    }
  }, [isParent]);

  useEffect(() => {
    if (isParent && children.length > 0 && !selectedChildId) return;

    const loadFees = async () => {
      try {
        setLoading(true);
        const params = isParent && selectedChildId ? { student_id: selectedChildId } : {};
        const [invRes, payRes] = await Promise.all([
          feeService.getInvoices(params),
          feeService.getPayments(params),
        ]);
        setInvoices(invRes.results || invRes);
        setPayments(payRes.results || payRes);
      } catch (err) {
        console.error('Failed to load fee records', err);
      } finally {
        setLoading(false);
      }
    };
    loadFees();
  }, [isParent, selectedChildId]);

  const activeInvoices = invoices.filter((i) => i.status !== 'CANCELLED');
  const totalPayable = activeInvoices.reduce((s, i) => s + Number(i.net_payable || 0), 0);
  const totalPaid = activeInvoices.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
  const totalBalance = activeInvoices.reduce((s, i) => s + Number(i.balance_amount || 0), 0);

  const invoiceColumns = [
    { key: 'invoice_number', label: 'Invoice No', render: (v) => <span className="font-mono text-xs font-bold text-[#17365D]">{v}</span> },
    {
      key: 'fee_name',
      label: 'Fee Description',
      render: (v, r) => (
        <div>
          <div className="font-semibold text-xs text-[#1E293B]">{v}</div>
          <div className="text-[11px] text-[#64748B]">{r.billing_period} • Due: {formatIndianDate(r.due_date)}</div>
        </div>
      ),
    },
    { key: 'net_payable', label: 'Net Payable', render: (v) => <span className="font-mono text-xs font-bold">{formatINR(v)}</span> },
    { key: 'paid_amount', label: 'Paid', render: (v) => <span className="font-mono text-xs text-[#16A34A]">{formatINR(v)}</span> },
    { key: 'balance_amount', label: 'Balance', render: (v) => <span className="font-mono text-xs font-bold text-[#DC2626]">{formatINR(v)}</span> },
    { key: 'status', label: 'Status', render: (v) => <FeeStatusBadge status={v} /> },
  ];

  const paymentColumns = [
    { key: 'receipt_number', label: 'Receipt No', render: (v) => <span className="font-mono text-xs font-bold text-[#17365D]">{v}</span> },
    { key: 'fee_name', label: 'Fee Head', render: (v) => <span className="text-xs font-medium text-[#1E293B]">{v}</span> },
    { key: 'payment_date', label: 'Date', render: (v) => <span className="text-xs text-[#64748B]">{formatIndianDate(v)}</span> },
    { key: 'payment_method_display', label: 'Method', render: (v) => <span className="text-xs text-[#64748B]">{v}</span> },
    { key: 'amount', label: 'Amount', render: (v) => <span className="font-mono text-xs font-bold text-[#16A34A]">{formatINR(v)}</span> },
    {
      key: 'actions',
      label: 'Receipt',
      cellClassName: 'text-right',
      render: (_, row) => (
        <Button
          variant="secondary"
          size="sm"
          icon={Receipt}
          onClick={async () => {
            const rcpt = await feeService.getReceipt(row.id);
            setReceiptData(rcpt);
          }}
        >
          Print Receipt
        </Button>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <PageHeader
        title="Fee Ledger & Payment Receipts"
        subtitle="View official school fee invoices, concessions, payment history, and printable A4 receipts."
        breadcrumbs={[
          { label: isParent ? 'Parent' : 'Student', path: isParent ? '/parent/dashboard' : '/student/dashboard' },
          { label: 'Fees' },
        ]}
        badge="Read-Only Ledger (INR)"
      />

      {isParent && children.length > 1 && (
        <Card className="p-4 mb-6 border border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#17365D]" />
            <span className="text-xs font-bold text-[#1E293B]">Select Enrolled Child:</span>
          </div>
          <div className="flex items-center gap-2">
            {children.map((child) => {
              const cId = child.id || child.student_id;
              const isSelected = selectedChildId === cId;
              return (
                <button
                  key={cId}
                  type="button"
                  onClick={() => setSelectedChildId(cId)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    isSelected
                      ? 'bg-[#17365D] text-white shadow-xs'
                      : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {child.student_name || child.first_name} ({child.admission_number})
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12">
          <LoadingState message="Loading fee ledger..." />
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Total Net Payable" value={formatINR(totalPayable)} subtitle="Current academic cycle" icon={CreditCard} iconColor="text-[#17365D]" iconBg="bg-[#17365D]/10" />
            <StatCard title="Total Paid" value={formatINR(totalPaid)} subtitle={`${payments.filter((p) => !p.is_reversed).length} Receipts issued`} icon={CheckCircle2} iconColor="text-[#16A34A]" iconBg="bg-[#16A34A]/10" />
            <StatCard title="Outstanding Balance" value={formatINR(totalBalance)} subtitle={totalBalance > 0 ? 'Payment due' : 'All cleared'} icon={AlertCircle} iconColor={totalBalance > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'} iconBg={totalBalance > 0 ? 'bg-[#DC2626]/10' : 'bg-[#16A34A]/10'} />
          </div>

          <div>
            <h3 className="text-base font-bold text-[#1E293B] mb-3">Fee Invoices</h3>
            <DataTable columns={invoiceColumns} data={invoices} emptyTitle="No Invoices Found" emptyMessage="No fee invoices have been issued yet." />
          </div>

          <div>
            <h3 className="text-base font-bold text-[#1E293B] mb-3">Payment History & Receipts</h3>
            <DataTable columns={paymentColumns} data={payments} emptyTitle="No Payments Recorded" emptyMessage="Completed payments and official receipts will appear here." />
          </div>
        </div>
      )}

      <ReceiptPrintModal isOpen={!!receiptData} onClose={() => setReceiptData(null)} receipt={receiptData} />
    </DashboardLayout>
  );
}
