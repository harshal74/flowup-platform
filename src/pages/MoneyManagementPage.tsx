/**
 * Money Management Page — SUPER_ADMIN only
 *
 * Tracks FlowUp platform business finances:
 *   REVENUE    — money actually received (e.g. subscription payments)
 *   INVESTMENT — capital put into the business
 *   EXPENSE    — operating costs
 *
 * Net Profit = Total Revenue − Total Investment − Total Expenses
 *
 * Note: subscriptionAmount on a restaurant = configured price (what the
 * restaurant SHOULD pay). A REVENUE transaction = money actually received.
 * These are intentionally separate.
 */

import { useState, useEffect, useCallback } from 'react';
import API from '../services/api';
import toast from 'react-hot-toast';

// ── Types ─────────────────────────────────────────────────────────

type TxType = 'REVENUE' | 'INVESTMENT' | 'EXPENSE';

interface Transaction {
  _id: string;
  type: TxType;
  category: string;
  amount: number;
  date: string;
  description: string;
  notes: string;
  restaurantId: string | null;
  restaurantName: string | null;
  createdByEmail: string;
  createdAt: string;
}

interface FinanceSummary {
  totalRevenue: number;
  totalInvestment: number;
  totalExpenses: number;
  netProfit: number;
  transactionCounts: { REVENUE: number; INVESTMENT: number; EXPENSE: number };
  totalRestaurants: number;
  restaurantsWithSubscription: number;
  formula: string;
  dateFrom: string | null;
  dateTo: string | null;
}

interface RestaurantOverview {
  restaurantId: string;
  restaurantName: string;
  accountStatus: string;
  expiresAt: string | null;
  subscriptionAmount: number;
  totalRevenueReceived: number;
  transactionCount: number;
  lastPaymentDate: string | null;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// ── Helpers ───────────────────────────────────────────────────────

function fmt(n: number): string {
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

const TYPE_COLOR: Record<TxType, string> = {
  REVENUE:    'text-green-400',
  INVESTMENT: 'text-blue-400',
  EXPENSE:    'text-red-400',
};
const TYPE_BG: Record<TxType, string> = {
  REVENUE:    'bg-green-500/15 border-green-500/30',
  INVESTMENT: 'bg-blue-500/15 border-blue-500/30',
  EXPENSE:    'bg-red-500/15 border-red-500/30',
};
const TYPE_SIGN: Record<TxType, string> = {
  REVENUE: '+', INVESTMENT: '−', EXPENSE: '−',
};

const REVENUE_CATEGORIES    = ['Subscription', 'One-time Payment', 'Setup Fee', 'Other Revenue'];
const INVESTMENT_CATEGORIES = ['Software Development', 'Infrastructure', 'Marketing', 'Equipment', 'Other Investment'];
const EXPENSE_CATEGORIES    = ['Hosting', 'Domain', 'Tools & Software', 'Marketing', 'Salary', 'Other Expense'];

// ── Add Transaction Modal ─────────────────────────────────────────

interface AddTxModalProps {
  type: TxType;
  restaurants: RestaurantOverview[];
  onClose: () => void;
  onSaved: () => void;
}

function AddTransactionModal({ type, restaurants, onClose, onSaved }: AddTxModalProps) {
  const [amount,      setAmount]      = useState('');
  const [date,        setDate]        = useState(() => new Date().toISOString().slice(0, 10));
  const [category,    setCategory]    = useState('');
  const [customCat,   setCustomCat]   = useState('');
  const [description, setDescription] = useState('');
  const [notes,       setNotes]       = useState('');
  const [restaurantId, setRestaurantId] = useState('');
  const [saving,      setSaving]      = useState(false);

  const categoryList = type === 'REVENUE' ? REVENUE_CATEGORIES : type === 'INVESTMENT' ? INVESTMENT_CATEGORIES : EXPENSE_CATEGORIES;
  const endpointMap: Record<TxType, string> = {
    REVENUE: '/platform/finance/revenue',
    INVESTMENT: '/platform/finance/investment',
    EXPENSE: '/platform/finance/expense',
  };
  const typeLabel = type.charAt(0) + type.slice(1).toLowerCase();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalCategory = category === '__custom__' ? customCat.trim() : category;
    if (!finalCategory) { toast.error('Category is required.'); return; }
    const n = Number(amount);
    if (!amount || isNaN(n) || n <= 0) { toast.error(`${typeLabel} amount must be greater than ₹0.`); return; }

    setSaving(true);
    try {
      await API.post(endpointMap[type], {
        amount: n,
        date,
        category: finalCategory,
        description: description.trim(),
        notes: notes.trim(),
        restaurantId: restaurantId || undefined,
      });
      toast.success(`${typeLabel} transaction saved.`);
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'w-full px-3 py-2.5 rounded-xl bg-gray-900 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500 placeholder-gray-600';
  const labelCls = 'block text-xs text-gray-400 mb-1';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-gray-900 rounded-2xl border border-gray-700 shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-gray-700">
          <h2 className={`font-bold text-white text-base`}>
            Add {typeLabel}
            <span className={`ml-2 text-xs px-2 py-0.5 rounded-full border ${TYPE_BG[type]} ${TYPE_COLOR[type]}`}>
              {type}
            </span>
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl leading-none">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-4">
          {/* Amount */}
          <div>
            <label className={labelCls}>Amount (₹) <span className="text-orange-400">*</span></label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-semibold pointer-events-none">₹</span>
              <input type="number" min={0.01} step={0.01} required value={amount} onChange={e => setAmount(e.target.value)}
                placeholder="0.00" className="w-full pl-8 pr-4 py-2.5 rounded-xl bg-gray-900 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500 placeholder-gray-600" />
            </div>
          </div>

          {/* Date */}
          <div>
            <label className={labelCls}>Date <span className="text-orange-400">*</span></label>
            <input type="date" required value={date} onChange={e => setDate(e.target.value)}
              className={inputCls} />
          </div>

          {/* Category */}
          <div>
            <label className={labelCls}>Category <span className="text-orange-400">*</span></label>
            <select value={category} onChange={e => setCategory(e.target.value)} required className={inputCls}>
              <option value="">Select category…</option>
              {categoryList.map(c => <option key={c} value={c}>{c}</option>)}
              <option value="__custom__">Other (custom)…</option>
            </select>
            {category === '__custom__' && (
              <input type="text" value={customCat} onChange={e => setCustomCat(e.target.value)}
                placeholder="Enter custom category" className={`${inputCls} mt-2`} />
            )}
          </div>

          {/* Restaurant (optional — relevant for REVENUE) */}
          {(type === 'REVENUE' || restaurantId) && (
            <div>
              <label className={labelCls}>Restaurant {type === 'REVENUE' ? '(optional)' : ''}</label>
              <select value={restaurantId} onChange={e => setRestaurantId(e.target.value)} className={inputCls}>
                <option value="">— None —</option>
                {restaurants.map(r => (
                  <option key={r.restaurantId} value={r.restaurantId}>{r.restaurantName}</option>
                ))}
              </select>
            </div>
          )}

          {/* Description */}
          <div>
            <label className={labelCls}>Description</label>
            <input type="text" value={description} onChange={e => setDescription(e.target.value)}
              placeholder="Short description (optional)" maxLength={500} className={inputCls} />
          </div>

          {/* Notes */}
          <div>
            <label className={labelCls}>Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)}
              placeholder="Additional notes (optional)" maxLength={1000} rows={2}
              className={`${inputCls} resize-none`} />
          </div>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-700 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold text-sm disabled:opacity-50">
              {saving ? 'Saving…' : `Save ${typeLabel}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Edit Transaction Modal ────────────────────────────────────────

interface EditTxModalProps {
  tx: Transaction;
  onClose: () => void;
  onSaved: () => void;
}

function EditTransactionModal({ tx, onClose, onSaved }: EditTxModalProps) {
  const [amount,      setAmount]      = useState(String(tx.amount));
  const [date,        setDate]        = useState(tx.date.slice(0, 10));
  const [category,    setCategory]    = useState(tx.category);
  const [description, setDescription] = useState(tx.description);
  const [notes,       setNotes]       = useState(tx.notes);
  const [saving,      setSaving]      = useState(false);
  const typeLabel = tx.type.charAt(0) + tx.type.slice(1).toLowerCase();
  const inputCls = 'w-full px-3 py-2.5 rounded-xl bg-gray-900 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500 placeholder-gray-600';
  const labelCls = 'block text-xs text-gray-400 mb-1';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!amount || isNaN(n) || n <= 0) { toast.error('Amount must be greater than ₹0.'); return; }
    if (!category.trim()) { toast.error('Category is required.'); return; }
    setSaving(true);
    try {
      await API.patch(`/platform/finance/transactions/${tx._id}`, {
        amount: n, date, category: category.trim(), description: description.trim(), notes: notes.trim(),
      });
      toast.success('Transaction updated.');
      onSaved(); onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update transaction.');
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-gray-900 rounded-2xl border border-gray-700 shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-gray-700">
          <h2 className="font-bold text-white text-base">Edit {typeLabel}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-4">
          <div>
            <label className={labelCls}>Amount (₹) <span className="text-orange-400">*</span></label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-semibold pointer-events-none">₹</span>
              <input type="number" min={0.01} step={0.01} required value={amount} onChange={e => setAmount(e.target.value)}
                className="w-full pl-8 pr-4 py-2.5 rounded-xl bg-gray-900 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500 placeholder-gray-600" />
            </div>
          </div>
          <div>
            <label className={labelCls}>Date <span className="text-orange-400">*</span></label>
            <input type="date" required value={date} onChange={e => setDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Category <span className="text-orange-400">*</span></label>
            <input type="text" required value={category} onChange={e => setCategory(e.target.value)} maxLength={100} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Description</label>
            <input type="text" value={description} onChange={e => setDescription(e.target.value)} maxLength={500} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Notes</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} maxLength={1000} className={`${inputCls} resize-none`} />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-700 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold text-sm disabled:opacity-50">
              {saving ? 'Saving…' : 'Update'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Delete Confirmation ───────────────────────────────────────────

interface DeleteConfirmProps {
  tx: Transaction;
  onClose: () => void;
  onDeleted: () => void;
}

function DeleteConfirmModal({ tx, onClose, onDeleted }: DeleteConfirmProps) {
  const [deleting, setDeleting] = useState(false);
  const handleDelete = async () => {
    setDeleting(true);
    try {
      await API.delete(`/platform/finance/transactions/${tx._id}`);
      toast.success('Transaction deleted.');
      onDeleted(); onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to delete transaction.');
    } finally { setDeleting(false); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-sm bg-gray-900 rounded-2xl border border-gray-700 p-5 shadow-2xl" onClick={e => e.stopPropagation()}>
        <h3 className="font-bold text-white mb-2">Delete Transaction</h3>
        <p className="text-sm text-gray-400 mb-4">
          Delete <strong className="text-white">{tx.category}</strong> — {fmt(tx.amount)} on {fmtDate(tx.date)}?
          This action uses soft delete and can be reviewed in audit logs.
        </p>
        <div className="flex gap-3">
          <button onClick={onClose} disabled={deleting} className="flex-1 py-2 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 text-sm">Keep</button>
          <button onClick={handleDelete} disabled={deleting} className="flex-1 py-2 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 hover:bg-red-500/30 text-sm font-semibold">
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Summary Card ─────────────────────────────────────────────────

function SummaryCard({ label, value, color, sub }: { label: string; value: number; color: string; sub?: string }) {
  const isNeg = value < 0;
  return (
    <div className="p-5 rounded-xl bg-gray-800 border border-gray-700">
      <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">{label}</p>
      <p className={`text-2xl font-bold ${isNeg ? 'text-red-400' : color}`}>{fmt(Math.abs(value))}</p>
      {isNeg && <p className="text-xs text-red-400/70 mt-0.5">Net loss</p>}
      {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────

export default function MoneyManagementPage() {
  const [summary,       setSummary]       = useState<FinanceSummary | null>(null);
  const [transactions,  setTransactions]  = useState<Transaction[]>([]);
  const [restaurants,   setRestaurants]   = useState<RestaurantOverview[]>([]);
  const [pagination,    setPagination]    = useState<Pagination>({ page: 1, limit: 30, total: 0, totalPages: 0 });
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [loadingTx,      setLoadingTx]    = useState(true);
  const [loadingRest,    setLoadingRest]  = useState(true);

  // Filters
  const [filterType,       setFilterType]       = useState('');
  const [filterRestaurant, setFilterRestaurant] = useState('');
  const [filterDateFrom,   setFilterDateFrom]   = useState('');
  const [filterDateTo,     setFilterDateTo]     = useState('');
  const [filterSearch,     setFilterSearch]     = useState('');
  const [txPage,           setTxPage]           = useState(1);
  const [activeTab,        setActiveTab]        = useState<'transactions' | 'restaurants'>('transactions');

  // Modals
  const [addModal,    setAddModal]    = useState<TxType | null>(null);
  const [editModal,   setEditModal]   = useState<Transaction | null>(null);
  const [deleteModal, setDeleteModal] = useState<Transaction | null>(null);

  // ── Data loaders ────────────────────────────────────────────────
  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const params = new URLSearchParams();
      if (filterDateFrom) params.set('dateFrom', filterDateFrom);
      if (filterDateTo)   params.set('dateTo',   filterDateTo);
      const res = await API.get(`/platform/finance/summary?${params}`);
      setSummary(res.data.data);
    } catch { toast.error('Failed to load finance summary.'); }
    finally { setLoadingSummary(false); }
  }, [filterDateFrom, filterDateTo]);

  const loadTransactions = useCallback(async () => {
    setLoadingTx(true);
    try {
      const params = new URLSearchParams();
      params.set('page',  String(txPage));
      params.set('limit', '30');
      if (filterType)       params.set('type',         filterType);
      if (filterRestaurant) params.set('restaurantId',  filterRestaurant);
      if (filterDateFrom)   params.set('dateFrom',      filterDateFrom);
      if (filterDateTo)     params.set('dateTo',        filterDateTo);
      if (filterSearch)     params.set('search',        filterSearch);
      const res = await API.get(`/platform/finance/transactions?${params}`);
      setTransactions(res.data.data || []);
      setPagination(res.data.pagination);
    } catch { toast.error('Failed to load transactions.'); }
    finally { setLoadingTx(false); }
  }, [txPage, filterType, filterRestaurant, filterDateFrom, filterDateTo, filterSearch]);

  const loadRestaurants = useCallback(async () => {
    setLoadingRest(true);
    try {
      const res = await API.get('/platform/finance/restaurants');
      setRestaurants(res.data.data || []);
    } catch { toast.error('Failed to load restaurant overview.'); }
    finally { setLoadingRest(false); }
  }, []);

  useEffect(() => { loadSummary(); },      [loadSummary]);
  useEffect(() => { loadTransactions(); }, [loadTransactions]);
  useEffect(() => { loadRestaurants(); },  [loadRestaurants]);
  // Reset to page 1 when filters change
  useEffect(() => { setTxPage(1); }, [filterType, filterRestaurant, filterDateFrom, filterDateTo, filterSearch]);

  const refreshAll = () => { loadSummary(); loadTransactions(); loadRestaurants(); };

  const inputCls = 'px-3 py-2 rounded-xl bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:border-orange-500 placeholder-gray-600';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Money Management</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Platform business financials — SUPER_ADMIN only
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setAddModal('REVENUE')}
            className="px-4 py-2 rounded-xl bg-green-500/20 border border-green-500/40 text-green-400 hover:bg-green-500/30 text-sm font-semibold transition-colors">
            + Revenue
          </button>
          <button onClick={() => setAddModal('INVESTMENT')}
            className="px-4 py-2 rounded-xl bg-blue-500/20 border border-blue-500/40 text-blue-400 hover:bg-blue-500/30 text-sm font-semibold transition-colors">
            + Investment
          </button>
          <button onClick={() => setAddModal('EXPENSE')}
            className="px-4 py-2 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 hover:bg-red-500/30 text-sm font-semibold transition-colors">
            + Expense
          </button>
        </div>
      </div>

      {/* Date range filter for summary */}
      <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-gray-800/60 border border-gray-700/50">
        <span className="text-xs text-gray-400 font-medium uppercase tracking-wide">Period:</span>
        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-500">From</label>
          <input type="date" value={filterDateFrom} onChange={e => setFilterDateFrom(e.target.value)}
            className={`${inputCls} text-xs py-1.5`} />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-500">To</label>
          <input type="date" value={filterDateTo} onChange={e => setFilterDateTo(e.target.value)}
            className={`${inputCls} text-xs py-1.5`} />
        </div>
        {(filterDateFrom || filterDateTo) && (
          <button onClick={() => { setFilterDateFrom(''); setFilterDateTo(''); }}
            className="text-xs text-orange-400 hover:text-orange-300">
            Clear (All Time)
          </button>
        )}
        {!filterDateFrom && !filterDateTo && (
          <span className="text-xs text-gray-600 italic">Showing all-time totals</span>
        )}
      </div>

      {/* Summary Cards */}
      {loadingSummary ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="h-24 rounded-xl bg-gray-800 animate-pulse" />)}
        </div>
      ) : summary ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <SummaryCard label="Total Revenue"    value={summary.totalRevenue}    color="text-green-400" sub={`${summary.transactionCounts.REVENUE} transactions`} />
          <SummaryCard label="Total Investment" value={summary.totalInvestment} color="text-blue-400"  sub={`${summary.transactionCounts.INVESTMENT} transactions`} />
          <SummaryCard label="Total Expenses"   value={summary.totalExpenses}   color="text-red-400"   sub={`${summary.transactionCounts.EXPENSE} transactions`} />
          <SummaryCard label="Net Profit"       value={summary.netProfit}       color="text-orange-400" sub={summary.formula} />
        </div>
      ) : null}

      {/* Formula note */}
      {summary && (
        <p className="text-xs text-gray-600 italic">
          {summary.formula} &nbsp;·&nbsp; {summary.restaurantsWithSubscription} of {summary.totalRestaurants} restaurants have a configured subscription amount
        </p>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-800">
        {(['transactions', 'restaurants'] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-orange-500 text-orange-400'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}>
            {tab === 'transactions' ? 'Transaction History' : 'Restaurant Subscriptions'}
          </button>
        ))}
      </div>

      {/* ── Transactions Tab ─────────────────────────────────────── */}
      {activeTab === 'transactions' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            <input type="text" placeholder="Search description, notes, restaurant…" value={filterSearch}
              onChange={e => setFilterSearch(e.target.value)}
              className={`${inputCls} flex-1 min-w-[200px]`} />
            <select value={filterType} onChange={e => setFilterType(e.target.value)} className={inputCls}>
              <option value="">All Types</option>
              <option value="REVENUE">Revenue</option>
              <option value="INVESTMENT">Investment</option>
              <option value="EXPENSE">Expense</option>
            </select>
            <select value={filterRestaurant} onChange={e => setFilterRestaurant(e.target.value)} className={inputCls}>
              <option value="">All Restaurants</option>
              {restaurants.map(r => (
                <option key={r.restaurantId} value={r.restaurantId}>{r.restaurantName}</option>
              ))}
            </select>
            {(filterType || filterRestaurant || filterSearch) && (
              <button onClick={() => { setFilterType(''); setFilterRestaurant(''); setFilterSearch(''); }}
                className="text-xs text-orange-400 hover:text-orange-300 px-3 py-2">
                Clear filters
              </button>
            )}
          </div>

          {/* Transaction table */}
          {loadingTx ? (
            <div className="space-y-2">
              {[1,2,3,4,5].map(i => <div key={i} className="h-14 rounded-xl bg-gray-800 animate-pulse" />)}
            </div>
          ) : transactions.length === 0 ? (
            <div className="py-16 text-center rounded-xl bg-gray-800/40 border border-gray-700/50">
              <p className="text-gray-400">No financial transactions yet.</p>
              <p className="text-sm text-gray-600 mt-1">Use the buttons above to add Revenue, Investment, or Expense entries.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-700">
              <table className="w-full text-sm">
                <thead className="bg-gray-800 border-b border-gray-700">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs text-gray-400 uppercase tracking-wide">Date</th>
                    <th className="px-4 py-3 text-left text-xs text-gray-400 uppercase tracking-wide">Type</th>
                    <th className="px-4 py-3 text-left text-xs text-gray-400 uppercase tracking-wide">Category</th>
                    <th className="px-4 py-3 text-left text-xs text-gray-400 uppercase tracking-wide">Restaurant</th>
                    <th className="px-4 py-3 text-left text-xs text-gray-400 uppercase tracking-wide">Description</th>
                    <th className="px-4 py-3 text-right text-xs text-gray-400 uppercase tracking-wide">Amount</th>
                    <th className="px-4 py-3 text-center text-xs text-gray-400 uppercase tracking-wide">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700/50">
                  {transactions.map(tx => (
                    <tr key={tx._id} className="hover:bg-gray-800/50 transition-colors">
                      <td className="px-4 py-3 text-gray-400 whitespace-nowrap">{fmtDate(tx.date)}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${TYPE_BG[tx.type]} ${TYPE_COLOR[tx.type]}`}>
                          {tx.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-300">{tx.category}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs">{tx.restaurantName || '—'}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs max-w-[180px] truncate">{tx.description || '—'}</td>
                      <td className={`px-4 py-3 text-right font-bold whitespace-nowrap ${TYPE_COLOR[tx.type]}`}>
                        {TYPE_SIGN[tx.type]}{fmt(tx.amount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button onClick={() => setEditModal(tx)}
                            className="px-2 py-1 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-300 text-xs transition-colors">
                            Edit
                          </button>
                          <button onClick={() => setDeleteModal(tx)}
                            className="px-2 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs transition-colors">
                            Del
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-gray-500">
                {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
              </p>
              <div className="flex items-center gap-2">
                <button onClick={() => setTxPage(p => Math.max(1, p - 1))} disabled={txPage <= 1}
                  className="px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 text-xs disabled:opacity-40">Previous</button>
                <span className="text-xs text-gray-400">Page {pagination.page} of {pagination.totalPages}</span>
                <button onClick={() => setTxPage(p => Math.min(pagination.totalPages, p + 1))} disabled={txPage >= pagination.totalPages}
                  className="px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 text-xs disabled:opacity-40">Next</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Restaurant Subscriptions Tab ───────────────────────────── */}
      {activeTab === 'restaurants' && (
        <div className="space-y-4">
          {loadingRest ? (
            <div className="space-y-2">{[1,2,3,4,5].map(i => <div key={i} className="h-14 rounded-xl bg-gray-800 animate-pulse" />)}</div>
          ) : restaurants.length === 0 ? (
            <div className="py-16 text-center rounded-xl bg-gray-800/40 border border-gray-700/50">
              <p className="text-gray-400">No restaurants found.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-700">
              <table className="w-full text-sm">
                <thead className="bg-gray-800 border-b border-gray-700">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs text-gray-400 uppercase tracking-wide">Restaurant</th>
                    <th className="px-4 py-3 text-left text-xs text-gray-400 uppercase tracking-wide">Status</th>
                    <th className="px-4 py-3 text-right text-xs text-gray-400 uppercase tracking-wide">Subscription</th>
                    <th className="px-4 py-3 text-right text-xs text-gray-400 uppercase tracking-wide">Revenue Received</th>
                    <th className="px-4 py-3 text-right text-xs text-gray-400 uppercase tracking-wide">Transactions</th>
                    <th className="px-4 py-3 text-left text-xs text-gray-400 uppercase tracking-wide">Last Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700/50">
                  {restaurants.map(r => {
                    const isExpired = r.expiresAt && new Date() >= new Date(r.expiresAt);
                    const isSuspended = r.accountStatus === 'SUSPENDED';
                    const statusLabel = isSuspended ? 'Suspended' : isExpired ? 'Expired' : 'Active';
                    const statusColor = isSuspended || isExpired ? 'bg-red-500/15 text-red-400 border-red-500/30' : 'bg-green-500/15 text-green-400 border-green-500/30';
                    return (
                      <tr key={r.restaurantId} className="hover:bg-gray-800/50 transition-colors">
                        <td className="px-4 py-3">
                          <p className="font-medium text-white">{r.restaurantName}</p>
                          <p className="text-xs text-gray-600 font-mono">{r.restaurantId}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusColor}`}>
                            {statusLabel}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {r.subscriptionAmount > 0
                            ? <span className="font-semibold text-white">{fmt(r.subscriptionAmount)}<span className="text-xs text-gray-500 font-normal">/mo</span></span>
                            : <span className="text-gray-600">—</span>
                          }
                        </td>
                        <td className="px-4 py-3 text-right">
                          {r.totalRevenueReceived > 0
                            ? <span className="font-bold text-green-400">{fmt(r.totalRevenueReceived)}</span>
                            : <span className="text-gray-600">₹0</span>
                          }
                        </td>
                        <td className="px-4 py-3 text-right text-gray-400">{r.transactionCount}</td>
                        <td className="px-4 py-3 text-gray-400 text-xs">
                          {r.lastPaymentDate ? fmtDate(r.lastPaymentDate) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-gray-800/60 border-t border-gray-700">
                  <tr>
                    <td className="px-4 py-3 font-semibold text-gray-300" colSpan={3}>Total</td>
                    <td className="px-4 py-3 text-right font-bold text-green-400">
                      {fmt(restaurants.reduce((s, r) => s + r.totalRevenueReceived, 0))}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-400">
                      {restaurants.reduce((s, r) => s + r.transactionCount, 0)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Modals ────────────────────────────────────────────────── */}
      {addModal && (
        <AddTransactionModal
          type={addModal}
          restaurants={restaurants}
          onClose={() => setAddModal(null)}
          onSaved={refreshAll}
        />
      )}
      {editModal && (
        <EditTransactionModal
          tx={editModal}
          onClose={() => setEditModal(null)}
          onSaved={refreshAll}
        />
      )}
      {deleteModal && (
        <DeleteConfirmModal
          tx={deleteModal}
          onClose={() => setDeleteModal(null)}
          onDeleted={refreshAll}
        />
      )}
    </div>
  );
}
