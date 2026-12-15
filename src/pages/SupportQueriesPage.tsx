import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import API from '../services/api';
import toast from 'react-hot-toast';
import { useNotification } from '../context/NotificationContext';

// ── Types ──────────────────────────────────────────────────────────
interface SupportQuery {
  _id:            string;
  restaurantId:   string;
  restaurantName: string;
  senderName:     string;
  senderEmail:    string;
  subject:        string;
  category:       string;
  message:        string;
  status:         'NEW' | 'IN_PROGRESS' | 'RESOLVED';
  adminResponse:  string | null;
  respondedAt:    string | null;
  internalNotes:  string;
  resolvedAt:     string | null;
  createdAt:      string;
  updatedAt:      string;
}

interface Summary { NEW: number; IN_PROGRESS: number; RESOLVED: number; total: number; }
interface Pagination { page: number; limit: number; total: number; totalPages: number; }

type StatusFilter = '' | 'NEW' | 'IN_PROGRESS' | 'RESOLVED';

const STATUS_STYLES: Record<string, string> = {
  NEW:         'bg-blue-500/20 text-blue-400',
  IN_PROGRESS: 'bg-amber-500/20 text-amber-400',
  RESOLVED:    'bg-green-500/20 text-green-400',
};
const STATUS_LABELS: Record<string, string> = {
  NEW: 'New', IN_PROGRESS: 'In Progress', RESOLVED: 'Resolved',
};
// Mirrors the backend transition rules (the backend is authoritative).
const ALLOWED_TRANSITIONS: Record<SupportQuery['status'], SupportQuery['status'][]> = {
  NEW:         ['IN_PROGRESS', 'RESOLVED'],
  IN_PROGRESS: ['RESOLVED'],
  RESOLVED:    ['IN_PROGRESS'],
};
const SEARCH_DEBOUNCE_MS = 300;
const CATEGORY_LABELS: Record<string, string> = {
  GENERAL: 'General', BILLING: 'Billing', TECHNICAL: 'Technical',
  ACCOUNT: 'Account', OTHER: 'Other',
};

// ── Detail Drawer ─────────────────────────────────────────────────
function QueryDetailDrawer({
  query, onClose, onSaved, onConflict,
}: {
  query: SupportQuery;
  onClose: () => void;
  onSaved: (updated: SupportQuery) => void;
  /** Called on HTTP 409 so the page can reload the latest copy. */
  onConflict: (id: string) => void;
}) {
  const [status,        setStatus]        = useState(query.status);
  const [adminResponse, setAdminResponse] = useState(query.adminResponse || '');
  const [internalNotes, setInternalNotes] = useState(query.internalNotes || '');
  const [saving,        setSaving]        = useState(false);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      // expectedUpdatedAt makes the server reject the save (409) if another
      // platform admin changed this query after it was opened here.
      const payload: Record<string, unknown> = { status, expectedUpdatedAt: query.updatedAt };
      if (adminResponse !== (query.adminResponse || '')) payload.adminResponse = adminResponse;
      if (internalNotes !== (query.internalNotes || '')) payload.internalNotes = internalNotes;

      const res = await API.patch(`/platform/support/queries/${query._id}`, payload);
      toast.success('Query updated.');
      onSaved(res.data.data);
      onClose();
    } catch (err: unknown) {
      const e = err as { response?: { status?: number; data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Failed to save.');
      if (e.response?.status === 409) onConflict(query._id);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/60"
         onClick={onClose}>
      <div className="w-full max-w-lg h-full bg-gray-900 border-l border-gray-800 overflow-y-auto"
           onClick={e => e.stopPropagation()}>
        <div className="p-6 space-y-5">

          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-gray-400 mb-1">{query.restaurantName} · {query.restaurantId}</p>
              <h2 className="text-lg font-bold text-white leading-snug">{query.subject}</h2>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLES[query.status]}`}>
                  {STATUS_LABELS[query.status]}
                </span>
                <span className="text-xs text-gray-500">
                  {CATEGORY_LABELS[query.category] || query.category}
                </span>
                <span className="text-xs text-gray-500">
                  {new Date(query.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-white p-1 shrink-0">✕</button>
          </div>

          {/* Sender */}
          <div className="bg-gray-800 rounded-xl p-4 space-y-1 text-sm">
            <p className="text-gray-400">From: <span className="text-white font-medium">{query.senderName}</span></p>
            <p className="text-gray-400">Email: <a href={`mailto:${query.senderEmail}`} className="text-orange-400 hover:underline">{query.senderEmail}</a></p>
          </div>

          {/* Original message */}
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Message</p>
            <p className="text-sm text-gray-200 whitespace-pre-wrap bg-gray-800 rounded-xl p-4 leading-relaxed">
              {query.message}
            </p>
          </div>

          {/* Status */}
          <div>
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-wide block mb-1.5">Status</label>
            <select
              value={status}
              onChange={e => setStatus(e.target.value as SupportQuery['status'])}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              {/* Only the current status and valid transitions are offered. */}
              {(['NEW', 'IN_PROGRESS', 'RESOLVED'] as const)
                .filter(s => s === query.status || ALLOWED_TRANSITIONS[query.status].includes(s))
                .map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
          </div>

          {/* Platform response (restaurant-visible) */}
          <div>
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-wide block mb-1.5">
              Response <span className="text-gray-500 normal-case font-normal">(visible to restaurant admin)</span>
            </label>
            <textarea
              value={adminResponse}
              onChange={e => setAdminResponse(e.target.value)}
              rows={5}
              maxLength={4000}
              placeholder="Write a response to the restaurant admin…"
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 resize-y"
            />
            <p className="text-xs text-gray-500 text-right mt-0.5">{adminResponse.length}/4000</p>
          </div>

          {/* Internal notes (platform-only) */}
          <div>
            <label className="text-xs font-semibold text-orange-400 uppercase tracking-wide block mb-1.5">
              Internal Notes <span className="text-gray-500 normal-case font-normal">(platform only — never shown to restaurant)</span>
            </label>
            <textarea
              value={internalNotes}
              onChange={e => setInternalNotes(e.target.value)}
              rows={3}
              maxLength={4000}
              placeholder="Private notes visible only to platform admins…"
              className="w-full bg-gray-800 border border-orange-900/40 rounded-xl px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 resize-y"
            />
            <p className="text-xs text-gray-500 text-right mt-0.5">{internalNotes.length}/4000</p>
          </div>

          {/* Save */}
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────
export default function SupportQueriesPage() {
  const [queries,    setQueries]    = useState<SupportQuery[]>([]);
  const [summary,    setSummary]    = useState<Summary>({ NEW: 0, IN_PROGRESS: 0, RESOLVED: 0, total: 0 });
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading,    setLoading]    = useState(true);
  const [search,     setSearch]     = useState('');
  // Debounced copy of `search` that actually drives requests.
  const [appliedSearch, setAppliedSearch] = useState('');
  const [status,     setStatus]     = useState<StatusFilter>('');
  const [page,       setPage]       = useState(1);
  const [selected,   setSelected]   = useState<SupportQuery | null>(null);
  const { applySupportCount } = useNotification();
  const [searchParams, setSearchParams] = useSearchParams();
  const openId = searchParams.get('open');

  // Only the newest list request may update state (prevents out-of-order results).
  const requestSeq = useRef(0);

  // Debounce typing; reset to page 1 together with the new term (one fetch).
  useEffect(() => {
    const term = search.trim();
    if (term === appliedSearch) return;
    const t = setTimeout(() => { setAppliedSearch(term); setPage(1); }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [search, appliedSearch]);

  const fetchQueries = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '20');
      if (appliedSearch) params.set('search', appliedSearch);
      if (status)        params.set('status', status);

      const res = await API.get(`/platform/support/queries?${params.toString()}`);
      if (seq !== requestSeq.current) return; // a newer request superseded this one
      setQueries(res.data.data || []);
      const sum = res.data.summary || { NEW: 0, IN_PROGRESS: 0, RESOLVED: 0, total: 0 };
      setSummary(sum);
      // The summary is global (unaffected by filters); keep the nav badge in
      // sync. The server timestamp lets a stale response lose to a newer event.
      applySupportCount(Number(sum.NEW), Number(res.data.summaryAt));
      setPagination(res.data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
    } catch {
      if (seq === requestSeq.current) toast.error('Failed to load queries.');
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [page, appliedSearch, status, applySupportCount]);

  useEffect(() => { fetchQueries(); }, [fetchQueries]);

  // Latest fetchQueries for async callbacks that outlive a render.
  const fetchQueriesRef = useRef(fetchQueries);
  fetchQueriesRef.current = fetchQueries;

  // Load one query into the drawer (deep link and conflict reload).
  const openQuery = useCallback(async (id: string) => {
    try {
      const res = await API.get(`/platform/support/queries/${encodeURIComponent(id)}`);
      setSelected(res.data.data);
    } catch {
      toast.error('Query not found.');
    }
  }, []);

  // Deep link from a live notification: /support-queries?open=<id>
  useEffect(() => {
    if (!openId) return;
    let cancelled = false;
    openQuery(openId).finally(() => {
      if (cancelled) return;
      setSearchParams(prev => {
        const next = new URLSearchParams(prev);
        next.delete('open');
        return next;
      }, { replace: true });
      fetchQueriesRef.current(); // make sure the new query is in the list
    });
    return () => { cancelled = true; };
  }, [openId, openQuery, setSearchParams]);

  const handleStatusFilter = (value: StatusFilter) => {
    setStatus(value);
    setPage(1);
  };

  const handleSaved = (updated: SupportQuery) => {
    setQueries(prev => prev.map(q => q._id === updated._id ? updated : q));
    // Re-sync summary cards and the nav badge from the server
    fetchQueries();
  };

  const handleConflict = (id: string) => {
    openQuery(id);   // reload the latest copy into the drawer
    fetchQueries();
  };

  const summaryCards = [
    { label: 'Total',       value: summary.total,       color: 'text-gray-300' },
    { label: 'New',         value: summary.NEW,         color: 'text-blue-400'  },
    { label: 'In Progress', value: summary.IN_PROGRESS, color: 'text-amber-400' },
    { label: 'Resolved',    value: summary.RESOLVED,    color: 'text-green-400' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Support Queries</h1>
        <p className="text-sm text-gray-400 mt-1">Queries submitted by restaurant admins.</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {summaryCards.map(c => (
          <div key={c.label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-xs text-gray-400 mb-1">{c.label}</p>
            <p className={`text-2xl font-bold ${c.color}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search restaurant, sender, subject…"
          className="flex-1 bg-gray-900 border border-gray-700 rounded-xl px-4 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
        />
        <select
          value={status}
          onChange={e => handleStatusFilter(e.target.value as StatusFilter)}
          className="bg-gray-900 border border-gray-700 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
        >
          <option value="">All Statuses</option>
          <option value="NEW">New</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="RESOLVED">Resolved</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-400">Loading…</div>
        ) : queries.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            {search || status ? 'No queries match your filters.' : 'No support queries submitted yet.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-800 text-xs text-gray-400 uppercase tracking-wide">
                  <th className="px-4 py-3 text-left">Restaurant</th>
                  <th className="px-4 py-3 text-left">Sender</th>
                  <th className="px-4 py-3 text-left">Subject</th>
                  <th className="px-4 py-3 text-left">Category</th>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {queries.map(q => (
                  <tr key={q._id} className="hover:bg-gray-800/40 transition-colors">
                    <td className="px-4 py-3">
                      <p className="text-white font-medium truncate max-w-[150px]">{q.restaurantName}</p>
                      <p className="text-xs text-gray-500">{q.restaurantId}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-gray-200 truncate max-w-[130px]">{q.senderName}</p>
                      <p className="text-xs text-gray-500 truncate max-w-[130px]">{q.senderEmail}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-200 max-w-[200px]">
                      <p className="truncate">{q.subject}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs">
                      {CATEGORY_LABELS[q.category] || q.category}
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                      {new Date(q.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLES[q.status]}`}>
                        {STATUS_LABELS[q.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setSelected(q)}
                        className="text-xs text-orange-400 hover:text-orange-300 font-medium"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-800 text-xs text-gray-400">
            <span>{pagination.total} total</span>
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-lg bg-gray-800 hover:bg-gray-700 disabled:opacity-40">
                Previous
              </button>
              <span>{page} / {pagination.totalPages}</span>
              <button disabled={page >= pagination.totalPages} onClick={() => setPage(p => p + 1)}
                className="px-3 py-1 rounded-lg bg-gray-800 hover:bg-gray-700 disabled:opacity-40">
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail drawer */}
      {selected && (
        <QueryDetailDrawer
          // Remount per query/version so form state never carries over from a
          // different (or outdated) query.
          key={`${selected._id}:${selected.updatedAt}`}
          query={selected}
          onClose={() => setSelected(null)}
          onSaved={handleSaved}
          onConflict={handleConflict}
        />
      )}
    </div>
  );
}
