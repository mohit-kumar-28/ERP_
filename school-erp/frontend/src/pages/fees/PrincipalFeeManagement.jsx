import React, { useState, useEffect } from 'react';
import {
  CreditCard,
  Plus,
  Download,
  Receipt,
  Percent,
  Ban,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  IndianRupee,
  RotateCcw,
  Layers,
  FileText,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import PageHeader from '../../components/dashboard/PageHeader';
import StatCard from '../../components/dashboard/StatCard';
import DataTable from '../../components/common/DataTable';
import SearchBar from '../../components/common/SearchBar';
import FilterDropdown from '../../components/common/FilterDropdown';
import Pagination from '../../components/common/Pagination';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import FeeStatusBadge, { formatINR } from '../../components/fees/FeeStatusBadge';
import ReceiptPrintModal from '../../components/fees/ReceiptPrintModal';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Card from '../../components/common/Card';
import { feeService } from '../../services/feeService';
import { academicService } from '../../services/academicService';
import { formatIndianDate } from '../../components/homework/DeadlineIndicator';

export default function PrincipalFeeManagement() {
  const [activeTab, setActiveTab] = useState('invoices'); // reports | invoices | structures | payments
  const [loading, setLoading] = useState(true);

  const [reportSummary, setReportSummary] = useState(null);
  const [structures, setStructures] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);

  const [academicYears, setAcademicYears] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Modals
  const [isStructureModalOpen, setIsStructureModalOpen] = useState(false);
  const [isBulkGenOpen, setIsBulkGenOpen] = useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [isConcessionOpen, setIsConcessionOpen] = useState(false);
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [isReverseOpen, setIsReverseOpen] = useState(false);
  const [receiptData, setReceiptData] = useState(null);

  const [activeInvoice, setActiveInvoice] = useState(null);
  const [activePayment, setActivePayment] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [formError, setFormError] = useState('');

  // Form states
  const [structureForm, setStructureForm] = useState({
    academic_year: '',
    academic_class: '',
    fee_name: '',
    description: '',
    category: 'TUITION',
    frequency: 'QUARTERLY',
    amount: '',
    due_date: '',
    late_fee_type: 'NONE',
    late_fee_value: '0.00',
  });

  const [bulkForm, setBulkForm] = useState({
    fee_structure_id: '',
    billing_period: 'Term 1 (2026-2027)',
    section_id: '',
  });

  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    payment_method: 'UPI',
    payment_date: new Date().toISOString().split('T')[0],
    transaction_reference: '',
    notes: '',
  });

  const [concessionForm, setConcessionForm] = useState({
    concession_type: 'FIXED',
    value: '',
    reason: '',
  });

  const [reasonInput, setReasonInput] = useState('');

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 4500);
  };

  useEffect(() => {
    Promise.all([
      academicService.getYears(),
      academicService.getClasses(),
      academicService.getSections({ page_size: 100 }),
    ])
      .then(([yrRes, clsRes, secRes]) => {
        const yrs = yrRes.results || yrRes;
        setAcademicYears(yrs);
        setClasses(clsRes.results || clsRes);
        setSections(secRes.results || secRes);
        const activeYr = yrs.find((y) => y.is_active);
        if (activeYr) {
          setStructureForm((prev) => ({ ...prev, academic_year: activeYr.id }));
        }
      })
      .catch(() => {});
  }, []);

  const loadTabData = async () => {
    try {
      setLoading(true);
      const [sumRes, strRes] = await Promise.all([
        feeService.getReportSummary({ academic_year: yearFilter || undefined }),
        feeService.getStructures({ academic_year: yearFilter || undefined }),
      ]);
      setReportSummary(sumRes);
      setStructures(strRes.results || strRes);

      if (activeTab === 'invoices') {
        const invRes = await feeService.getInvoices({
          search: searchQuery || undefined,
          status: statusFilter || undefined,
          academic_class: classFilter || undefined,
          academic_year: yearFilter || undefined,
          page: currentPage,
        });
        setInvoices(invRes.results || invRes);
        setTotalCount(invRes.count ?? (invRes.results || invRes).length);
      } else if (activeTab === 'payments') {
        const payRes = await feeService.getPayments({
          search: searchQuery || undefined,
          page: currentPage,
        });
        setPayments(payRes.results || payRes);
        setTotalCount(payRes.count ?? (payRes.results || payRes).length);
      }
    } catch (err) {
      showToast('Failed to load fee management data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTabData();
  }, [activeTab, searchQuery, statusFilter, classFilter, yearFilter, currentPage]);

  const handleCreateStructure = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      await feeService.createStructure(structureForm);
      showToast('Fee structure created successfully.');
      setIsStructureModalOpen(false);
      loadTabData();
    } catch (err) {
      setFormError(JSON.stringify(err.response?.data || 'Invalid fee structure fields.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleBulkGenerate = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      const res = await feeService.generateBulkInvoices({
        fee_structure_id: Number(bulkForm.fee_structure_id),
        billing_period: bulkForm.billing_period,
        section_id: bulkForm.section_id ? Number(bulkForm.section_id) : null,
      });
      showToast(res.detail);
      setIsBulkGenOpen(false);
      loadTabData();
    } catch (err) {
      setFormError(err.response?.data?.detail || 'Failed to generate invoices.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      const payment = await feeService.recordPayment({
        invoice: activeInvoice.id,
        amount: paymentForm.amount,
        payment_method: paymentForm.payment_method,
        payment_date: paymentForm.payment_date,
        transaction_reference: paymentForm.transaction_reference || null,
        notes: paymentForm.notes,
      });
      showToast(`Payment recorded! Receipt: ${payment.receipt_number}`);
      setIsPaymentOpen(false);
      const rcpt = await feeService.getReceipt(payment.id);
      setReceiptData(rcpt);
      loadTabData();
    } catch (err) {
      const d = err.response?.data;
      setFormError(d?.amount?.[0] || d?.transaction_reference?.[0] || d?.detail || 'Payment failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleApplyConcession = async (e) => {
    e.preventDefault();
    setFormError('');
    setActionLoading(true);
    try {
      await feeService.applyConcession(activeInvoice.id, concessionForm);
      showToast('Concession applied and audited.');
      setIsConcessionOpen(false);
      loadTabData();
    } catch (err) {
      setFormError(err.response?.data?.value?.[0] || err.response?.data?.detail || 'Concession failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelInvoice = async () => {
    if (!reasonInput.trim()) return;
    setActionLoading(true);
    try {
      await feeService.cancelInvoice(activeInvoice.id, { reason: reasonInput.trim() });
      showToast('Invoice cancelled.');
      setIsCancelOpen(false);
      setReasonInput('');
      loadTabData();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Cannot cancel invoice.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReversePayment = async () => {
    if (!reasonInput.trim()) return;
    setActionLoading(true);
    try {
      await feeService.reversePayment(activePayment.id, { reason: reasonInput.trim() });
      showToast('Payment reversed and invoice balance updated.');
      setIsReverseOpen(false);
      setReasonInput('');
      loadTabData();
    } catch (err) {
      showToast(err.response?.data?.detail || 'Failed to reverse payment.', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const blob = await feeService.exportCsv();
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'school_fee_report.csv');
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (err) {
      showToast('Failed to export CSV.', 'error');
    }
  };

  const invoiceColumns = [
    {
      key: 'invoice_number',
      label: 'Invoice No',
      render: (val) => (
        <span className="font-mono text-xs font-bold text-[#17365D] bg-[#17365D]/10 px-2 py-0.5 rounded">
          {val}
        </span>
      ),
    },
    {
      key: 'student_name',
      label: 'Student',
      render: (val, row) => (
        <div>
          <div className="font-semibold text-sm text-[#1E293B]">{val}</div>
          <div className="text-xs text-[#64748B]">{row.admission_number} • {row.class_section_name}</div>
        </div>
      ),
    },
    {
      key: 'fee_name',
      label: 'Fee Head',
      render: (val, row) => (
        <div>
          <div className="font-medium text-xs text-[#1E293B]">{val}</div>
          <div className="text-[11px] text-[#64748B]">{row.billing_period}</div>
        </div>
      ),
    },
    {
      key: 'net_payable',
      label: 'Net Payable',
      render: (val) => <span className="font-mono text-xs font-bold text-[#1E293B]">{formatINR(val)}</span>,
    },
    {
      key: 'balance_amount',
      label: 'Balance Due',
      render: (val) => (
        <span className={`font-mono text-xs font-bold ${Number(val) > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'}`}>
          {formatINR(val)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => <FeeStatusBadge status={val} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      cellClassName: 'text-right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1">
          {row.status !== 'PAID' && row.status !== 'CANCELLED' && (
            <>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setActiveInvoice(row);
                  setPaymentForm({
                    amount: row.balance_amount,
                    payment_method: 'UPI',
                    payment_date: new Date().toISOString().split('T')[0],
                    transaction_reference: '',
                    notes: '',
                  });
                  setFormError('');
                  setIsPaymentOpen(true);
                }}
              >
                Collect
              </Button>
              <button
                type="button"
                onClick={() => {
                  setActiveInvoice(row);
                  setConcessionForm({ concession_type: 'FIXED', value: '', reason: '' });
                  setFormError('');
                  setIsConcessionOpen(true);
                }}
                className="p-1.5 text-[#64748B] hover:text-[#17365D] hover:bg-[#F1F5F9] rounded-lg"
                title="Apply Concession"
              >
                <Percent className="w-3.5 h-3.5" />
              </button>
              {Number(row.paid_amount) === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveInvoice(row);
                    setReasonInput('');
                    setIsCancelOpen(true);
                  }}
                  className="p-1.5 text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 rounded-lg"
                  title="Cancel Invoice"
                >
                  <Ban className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}
          {row.payments?.length > 0 && (
            <button
              type="button"
              onClick={async () => {
                const latest = row.payments[0];
                const rcpt = await feeService.getReceipt(latest.id);
                setReceiptData(rcpt);
              }}
              className="p-1.5 text-[#3B82F6] hover:bg-blue-50 rounded-lg"
              title="Latest Receipt"
            >
              <Receipt className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const paymentColumns = [
    {
      key: 'receipt_number',
      label: 'Receipt No',
      render: (val, row) => (
        <div>
          <span className="font-mono text-xs font-bold text-[#17365D]">{val}</span>
          {row.is_reversed && <span className="ml-2 text-[10px] font-bold text-[#DC2626] bg-red-50 px-1.5 py-0.5 rounded">REVERSED</span>}
        </div>
      ),
    },
    {
      key: 'student_name',
      label: 'Student',
      render: (val, row) => (
        <div>
          <div className="font-semibold text-xs text-[#1E293B]">{val}</div>
          <div className="text-[11px] text-[#64748B]">{row.admission_number} • {row.invoice_number}</div>
        </div>
      ),
    },
    {
      key: 'payment_date',
      label: 'Date',
      render: (val) => <span className="text-xs text-[#64748B]">{formatIndianDate(val)}</span>,
    },
    {
      key: 'payment_method_display',
      label: 'Method',
      render: (val, row) => (
        <div>
          <div className="text-xs font-medium text-[#1E293B]">{val}</div>
          {row.transaction_reference && <div className="font-mono text-[10px] text-[#64748B]">{row.transaction_reference}</div>}
        </div>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (val) => <span className="font-mono text-xs font-bold text-[#16A34A]">{formatINR(val)}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      cellClassName: 'text-right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            icon={Receipt}
            onClick={async () => {
              const rcpt = await feeService.getReceipt(row.id);
              setReceiptData(rcpt);
            }}
          >
            Receipt
          </Button>
          {!row.is_reversed && (
            <button
              type="button"
              onClick={() => {
                setActivePayment(row);
                setReasonInput('');
                setIsReverseOpen(true);
              }}
              className="p-1.5 text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 rounded-lg"
              title="Reverse Payment"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const structureColumns = [
    { key: 'fee_name', label: 'Fee Name', render: (v) => <span className="font-bold text-xs text-[#1E293B]">{v}</span> },
    { key: 'category_display', label: 'Category', render: (v) => <span className="text-xs text-[#64748B]">{v}</span> },
    { key: 'academic_class_name', label: 'Class', render: (v) => <span className="text-xs font-semibold text-[#17365D]">{v}</span> },
    { key: 'frequency_display', label: 'Frequency', render: (v) => <span className="text-xs text-[#64748B]">{v}</span> },
    { key: 'amount', label: 'Amount', render: (v) => <span className="font-mono text-xs font-bold text-[#1E293B]">{formatINR(v)}</span> },
    { key: 'due_date', label: 'Due Date', render: (v) => <span className="text-xs text-[#64748B]">{formatIndianDate(v)}</span> },
  ];

  return (
    <DashboardLayout>
      <PageHeader
        title="Fee Management & Collections"
        subtitle="Manage institutional fee structures, student invoices, concessions, offline payments, and A4 receipts."
        breadcrumbs={[{ label: 'Principal', path: '/principal/dashboard' }, { label: 'Fee Management' }]}
        badge="Financial Control (INR)"
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="md" icon={Download} onClick={handleExportCsv}>
              Export CSV
            </Button>
            <Button variant="outline" size="md" icon={Plus} onClick={() => { setFormError(''); setIsStructureModalOpen(true); }}>
              New Fee Structure
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={Layers}
              onClick={() => {
                setFormError('');
                setBulkForm((p) => ({ ...p, fee_structure_id: structures[0]?.id || '' }));
                setIsBulkGenOpen(true);
              }}
            >
              Generate Invoices
            </Button>
          </div>
        }
      />

      {toastMessage && (
        <div className={`mb-6 p-4 rounded-2xl text-white flex items-center justify-between text-xs ${toastMessage.type === 'error' ? 'bg-[#DC2626]' : 'bg-[#17365D]'}`}>
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{toastMessage.message}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="font-bold underline">Dismiss</button>
        </div>
      )}

      {/* Top Financial KPIs */}
      {reportSummary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatCard
            title="Total Net Invoiced"
            value={formatINR(reportSummary.total_invoiced)}
            subtitle="After concessions & late fees"
            icon={FileText}
            iconColor="text-[#17365D]"
            iconBg="bg-[#17365D]/10"
          />
          <StatCard
            title="Total Collected"
            value={formatINR(reportSummary.total_collected)}
            subtitle={`${reportSummary.collection_percentage}% Collection Rate`}
            icon={IndianRupee}
            iconColor="text-[#16A34A]"
            iconBg="bg-[#16A34A]/10"
          />
          <StatCard
            title="Total Outstanding"
            value={formatINR(reportSummary.total_outstanding)}
            subtitle={`${reportSummary.status_counts?.overdue || 0} Overdue Invoices`}
            icon={AlertCircle}
            iconColor="text-[#DC2626]"
            iconBg="bg-[#DC2626]/10"
          />
          <StatCard
            title="Paid Invoices"
            value={reportSummary.status_counts?.paid || 0}
            subtitle={`${reportSummary.status_counts?.partial || 0} Partial • ${reportSummary.status_counts?.unpaid || 0} Unpaid`}
            icon={CheckCircle2}
            iconColor="text-[#3B82F6]"
            iconBg="bg-[#3B82F6]/10"
          />
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 mb-6 border-b border-[#E2E8F0] pb-3">
        {[
          { id: 'invoices', label: 'Student Invoices' },
          { id: 'payments', label: 'Payment History & Receipts' },
          { id: 'structures', label: 'Fee Structures' },
          { id: 'reports', label: 'Collection Analytics' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setActiveTab(t.id);
              setCurrentPage(1);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#17365D] text-white shadow-xs'
                : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters for Invoices / Payments */}
      {(activeTab === 'invoices' || activeTab === 'payments') && (
        <Card className="p-4 mb-6 border border-[#E2E8F0]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <SearchBar
              value={searchQuery}
              onChange={(v) => { setSearchQuery(v); setCurrentPage(1); }}
              placeholder={activeTab === 'invoices' ? 'Search invoice no, student...' : 'Search receipt no, reference...'}
            />
            {activeTab === 'invoices' && (
              <>
                <FilterDropdown
                  value={statusFilter}
                  onChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}
                  options={[
                    { value: 'UNPAID', label: 'Unpaid' },
                    { value: 'PARTIAL', label: 'Partially Paid' },
                    { value: 'PAID', label: 'Paid' },
                    { value: 'OVERDUE', label: 'Overdue' },
                    { value: 'CANCELLED', label: 'Cancelled' },
                  ]}
                  placeholder="All Statuses"
                />
                <FilterDropdown
                  value={classFilter}
                  onChange={(v) => { setClassFilter(v); setCurrentPage(1); }}
                  options={classes.map((c) => ({ value: c.id, label: c.name }))}
                  placeholder="All Classes"
                />
                <FilterDropdown
                  value={yearFilter}
                  onChange={(v) => { setYearFilter(v); setCurrentPage(1); }}
                  options={academicYears.map((y) => ({ value: y.id, label: y.name }))}
                  placeholder="All Academic Years"
                />
              </>
            )}
          </div>
        </Card>
      )}

      {/* Tab Content */}
      {activeTab === 'invoices' && (
        <>
          <DataTable columns={invoiceColumns} data={invoices} loading={loading} emptyTitle="No Invoices Found" />
          <div className="mt-4">
            <Pagination currentPage={currentPage} totalPages={Math.ceil(totalCount / 20) || 1} totalItems={totalCount} pageSize={20} onPageChange={setCurrentPage} />
          </div>
        </>
      )}

      {activeTab === 'payments' && (
        <>
          <DataTable columns={paymentColumns} data={payments} loading={loading} emptyTitle="No Payments Recorded" />
          <div className="mt-4">
            <Pagination currentPage={currentPage} totalPages={Math.ceil(totalCount / 20) || 1} totalItems={totalCount} pageSize={20} onPageChange={setCurrentPage} />
          </div>
        </>
      )}

      {activeTab === 'structures' && (
        <DataTable columns={structureColumns} data={structures} loading={loading} emptyTitle="No Fee Structures" />
      )}

      {activeTab === 'reports' && reportSummary && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6 border border-[#E2E8F0]">
            <h3 className="text-base font-bold text-[#17365D] mb-4">Class-Wise Collection Summary</h3>
            <div className="space-y-3 text-xs">
              {reportSummary.class_wise?.map((c, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                  <div>
                    <div className="font-bold text-[#1E293B]">{c.fee_structure__academic_class__name}</div>
                    <div className="text-[#64748B]">{c.count} Invoices</div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="font-bold text-[#16A34A]">Collected: {formatINR(c.collected)}</div>
                    <div className="text-[#DC2626]">Due: {formatINR(c.outstanding)}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-6 border border-[#E2E8F0]">
            <h3 className="text-base font-bold text-[#17365D] mb-4">Category-Wise Collection Summary</h3>
            <div className="space-y-3 text-xs">
              {reportSummary.category_wise?.map((cat, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                  <div className="font-bold text-[#1E293B]">{cat.fee_structure__category}</div>
                  <div className="text-right font-mono">
                    <div className="font-bold text-[#16A34A]">Collected: {formatINR(cat.collected)}</div>
                    <div className="text-[#DC2626]">Due: {formatINR(cat.outstanding)}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Modal: Create Fee Structure */}
      {isStructureModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex justify-between items-center">
              <h3 className="text-lg font-bold text-[#17365D]">Create Fee Structure</h3>
              <button onClick={() => setIsStructureModalOpen(false)} className="text-[#94A3B8]">✕</button>
            </div>
            <form onSubmit={handleCreateStructure} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {formError && <div className="p-3 rounded-xl bg-red-50 text-xs text-[#DC2626]">{formError}</div>}
              <Input label="Fee Name" required value={structureForm.fee_name} onChange={(e) => setStructureForm({ ...structureForm, fee_name: e.target.value })} placeholder="e.g. Term 1 Tuition Fee" />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Academic Year</label>
                  <select required value={structureForm.academic_year} onChange={(e) => setStructureForm({ ...structureForm, academic_year: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                    <option value="">Select Year</option>
                    {academicYears.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Class</label>
                  <select required value={structureForm.academic_class} onChange={(e) => setStructureForm({ ...structureForm, academic_class: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                    <option value="">Select Class</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Category</label>
                  <select value={structureForm.category} onChange={(e) => setStructureForm({ ...structureForm, category: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                    <option value="TUITION">Tuition Fee</option>
                    <option value="ADMISSION">Admission Fee</option>
                    <option value="EXAMINATION">Examination Fee</option>
                    <option value="TRANSPORT">Transport Fee</option>
                    <option value="LIBRARY">Library Fee</option>
                    <option value="LABORATORY">Laboratory Fee</option>
                    <option value="ACTIVITY">Activity Fee</option>
                    <option value="OTHER">Other Fee</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Frequency</label>
                  <select value={structureForm.frequency} onChange={(e) => setStructureForm({ ...structureForm, frequency: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                    <option value="ONE_TIME">One-Time</option>
                    <option value="MONTHLY">Monthly</option>
                    <option value="QUARTERLY">Quarterly</option>
                    <option value="HALF_YEARLY">Half-Yearly</option>
                    <option value="YEARLY">Yearly</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Amount (₹)" type="number" step="0.01" min="1" required value={structureForm.amount} onChange={(e) => setStructureForm({ ...structureForm, amount: e.target.value })} />
                <Input label="Due Date" type="date" required value={structureForm.due_date} onChange={(e) => setStructureForm({ ...structureForm, due_date: e.target.value })} />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsStructureModalOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={actionLoading}>{actionLoading ? 'Saving...' : 'Create Structure'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Bulk Generate Invoices */}
      {isBulkGenOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex justify-between items-center">
              <h3 className="text-lg font-bold text-[#17365D]">Generate Student Invoices</h3>
              <button onClick={() => setIsBulkGenOpen(false)} className="text-[#94A3B8]">✕</button>
            </div>
            <form onSubmit={handleBulkGenerate} className="p-6 space-y-4">
              {formError && <div className="p-3 rounded-xl bg-red-50 text-xs text-[#DC2626]">{formError}</div>}
              <div>
                <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Fee Structure</label>
                <select required value={bulkForm.fee_structure_id} onChange={(e) => setBulkForm({ ...bulkForm, fee_structure_id: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                  <option value="">Select Fee Structure</option>
                  {structures.map((s) => <option key={s.id} value={s.id}>{s.fee_name} - {s.academic_class_name} ({formatINR(s.amount)})</option>)}
                </select>
              </div>
              <Input label="Billing Period" required value={bulkForm.billing_period} onChange={(e) => setBulkForm({ ...bulkForm, billing_period: e.target.value })} placeholder="e.g. April 2026 or Term 1" />
              <div>
                <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Specific Section (Optional)</label>
                <select value={bulkForm.section_id} onChange={(e) => setBulkForm({ ...bulkForm, section_id: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                  <option value="">All Sections of Fee Class</option>
                  {sections.map((s) => <option key={s.id} value={s.id}>{s.academic_class_name} - {s.name}</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsBulkGenOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={actionLoading}>{actionLoading ? 'Generating...' : 'Generate Invoices'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Payment */}
      {isPaymentOpen && activeInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-[#17365D]">Record Fee Payment</h3>
                <p className="text-xs text-[#64748B]">{activeInvoice.student_name} • Balance: {formatINR(activeInvoice.balance_amount)}</p>
              </div>
              <button onClick={() => setIsPaymentOpen(false)} className="text-[#94A3B8]">✕</button>
            </div>
            <form onSubmit={handleRecordPayment} className="p-6 space-y-4">
              {formError && <div className="p-3 rounded-xl bg-red-50 text-xs text-[#DC2626]">{formError}</div>}
              <Input label="Amount Received (₹)" type="number" step="0.01" min="1" max={activeInvoice.balance_amount} required value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Payment Method</label>
                  <select value={paymentForm.payment_method} onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="OTHER">Other Offline</option>
                  </select>
                </div>
                <Input label="Payment Date" type="date" required value={paymentForm.payment_date} onChange={(e) => setPaymentForm({ ...paymentForm, payment_date: e.target.value })} />
              </div>
              <Input label="Transaction / Cheque Reference" value={paymentForm.transaction_reference} onChange={(e) => setPaymentForm({ ...paymentForm, transaction_reference: e.target.value })} placeholder="Optional UTR / Cheque No" />
              <Input label="Notes" value={paymentForm.notes} onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })} placeholder="Optional remarks" />
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsPaymentOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={actionLoading}>{actionLoading ? 'Recording...' : 'Confirm & Issue Receipt'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Apply Concession */}
      {isConcessionOpen && activeInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-[#E2E8F0] overflow-hidden">
            <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex justify-between items-center">
              <h3 className="text-lg font-bold text-[#17365D]">Apply Concession / Scholarship</h3>
              <button onClick={() => setIsConcessionOpen(false)} className="text-[#94A3B8]">✕</button>
            </div>
            <form onSubmit={handleApplyConcession} className="p-6 space-y-4">
              {formError && <div className="p-3 rounded-xl bg-red-50 text-xs text-[#DC2626]">{formError}</div>}
              <div>
                <label className="text-xs font-semibold uppercase text-[#1E293B] block mb-1">Concession Type</label>
                <select value={concessionForm.concession_type} onChange={(e) => setConcessionForm({ ...concessionForm, concession_type: e.target.value })} className="w-full px-3 py-2 text-sm rounded-xl border border-[#E2E8F0]">
                  <option value="FIXED">Fixed Amount (₹)</option>
                  <option value="PERCENTAGE">Percentage (%)</option>
                  <option value="SCHOLARSHIP">Scholarship (₹)</option>
                  <option value="ADJUSTMENT">Authorized Adjustment (₹)</option>
                </select>
              </div>
              <Input label={concessionForm.concession_type === 'PERCENTAGE' ? 'Percentage (%)' : 'Amount (₹)'} type="number" step="0.01" min="0" required value={concessionForm.value} onChange={(e) => setConcessionForm({ ...concessionForm, value: e.target.value })} />
              <Input label="Approval Reason" required value={concessionForm.reason} onChange={(e) => setConcessionForm({ ...concessionForm, reason: e.target.value })} placeholder="e.g. Academic Merit / Sibling Concession" />
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <Button variant="secondary" type="button" onClick={() => setIsConcessionOpen(false)}>Cancel</Button>
                <Button variant="primary" type="submit" disabled={actionLoading}>Apply Concession</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Invoice Confirmation */}
      {isCancelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E8F0]">
            <h3 className="text-lg font-bold text-[#DC2626]">Cancel Invoice {activeInvoice?.invoice_number}</h3>
            <p className="text-xs text-[#64748B]">Enter an official audit reason for cancelling this invoice:</p>
            <Input required value={reasonInput} onChange={(e) => setReasonInput(e.target.value)} placeholder="Cancellation reason..." />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setIsCancelOpen(false)}>Close</Button>
              <Button variant="danger" onClick={handleCancelInvoice} disabled={!reasonInput.trim() || actionLoading}>Confirm Cancel</Button>
            </div>
          </div>
        </div>
      )}

      {/* Reverse Payment Confirmation */}
      {isReverseOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-[#E2E8F0]">
            <h3 className="text-lg font-bold text-[#DC2626]">Reverse Receipt {activePayment?.receipt_number}</h3>
            <p className="text-xs text-[#64748B]">This will restore {formatINR(activePayment?.amount)} to the invoice balance and log an audit entry:</p>
            <Input required value={reasonInput} onChange={(e) => setReasonInput(e.target.value)} placeholder="e.g. Cheque bounced / Entry error" />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setIsReverseOpen(false)}>Close</Button>
              <Button variant="danger" onClick={handleReversePayment} disabled={!reasonInput.trim() || actionLoading}>Confirm Reversal</Button>
            </div>
          </div>
        </div>
      )}

      {/* Printable A4 Receipt */}
      <ReceiptPrintModal isOpen={!!receiptData} onClose={() => setReceiptData(null)} receipt={receiptData} />
    </DashboardLayout>
  );
}
