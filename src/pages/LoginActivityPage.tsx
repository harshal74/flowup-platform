import { useState, useEffect, useCallback } from 'react';
import API from '../services/api';

// ── Types ───────────────────────────────────────────────────────
interface LoginRecord {
  _id: string;
  identifier: string | null;
  role: string | null;
  restaurantId: string | null;
  restaurantName: string | null;
  status: 'SUCCESS' | 'FAILED';
  failureReason: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  deviceType: 'Desktop' | 'Mobile' | 'Tablet' | 'Unknown';
  browser: string | null;
  operatingSystem: string | null;
  loginAt: string;
}

interface Summary { total: number; successful: number; failed: number; today: number; }
interface Pagination { page: number; limit: number; total: number; totalPages: number; }

// ── Helpers ─────────────────────────────────────────────────────
const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN:       'Restaurant Admin',
  CHEF:        'Chef',
  WAITER:      'Waiter',
  ASSISTANT:   'Assistant',
};

const DEVICE_ICON: Record<string, string> = {
  Desktop: '🖥',
  Mobile:  '📱',
  Tablet:  '📲',
  Unknown: '❓',
};

function roleLabel(role: string | null) {
  if (!role) return '—';
  return ROLE_LABELS[role] || role;
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
}

// ── Sub-components ───────────────────────────────────────────────
function StatusBadge({ status }: { status: 'SUCCESS' | 'FAILED' }) {
  return status === 'SUCCESS' ? (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold
                     bg-green-500/20 text-green-400 uppercase tracking-wide">
      ✓ Success
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold
                     bg-red-500/20 text-red-400 uppercase tracking-wide">
      ✕ Failed
    </span>
  );
}

function SummaryCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="p-4 rounded-xl bg-gray-800 border border-gray-700">
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      <p className={`text-2xl font-bold ${color}`}>{value.toLocaleString()}</p>
    </div>
  );
}

// ── Detail Drawer ───────────────────────────────────────────────
function DetailDrawer({ record, onClose }: { record: LoginRecord; onClose: () => void }) {
  const rows: [string, string | null][] = [
    ['Account',           record.identifier || '—'],
    ['Role',              roleLabel(record.role)],
    ['Restaurant',        record.restaurantName || (record.restaurantId ? record.restaurantId : '— (Platform)')],
    ['Login Time',        formatDateTime(record.loginAt)],
    ['Status',            record.status],
    ['Failure Reason',    record.failureReason || '—'],
    ['IP Address',        record.ipAddress || '—'],
    ['Device',            record.deviceType || '—'],
    ['Browser',           record.browser || '—'],
    ['Operating System',  record.operatingSystem || '—'],
    ['User Agent',        record.userAgent || '—'],
  ];

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md
                      bg-gray-900 border-l border-gray-700 flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-700 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-orange-500/20 flex items-center justify-center text-orange-400 text-lg">
              {DEVICE_ICON[record.deviceType] || '❓'}
            </div>
            <div>
              <p className="font-bold text-white text-sm">{record.identifier || 'Unknown account'}</p>
              <p className="text-xs text-gray-500">{formatDateTime(record.loginAt)}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white text-xl w-8 h-8 flex items-center justify-center
                       rounded-lg hover:bg-gray-700 transition-colors"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          <div className="mb-4">
            <StatusBadge status={record.status} />
          </div>
          <div className="rounded-xl bg-gray-800 border border-gray-700 divide-y divide-gray-700/60">
            {rows.map(([label, value]) => (
              <div key={label} className="flex items-start gap-3 px-4 py-3">
                <span className="text-xs text-gray-500 w-32 shrink-0 pt-0.5">{label}</span>
                <span className={`text-sm text-white break-all ${
                  label === 'User Agent' ? 'font-mono text-xs text-gray-400' : ''
                }`}>
                  {label === 'Status' ? <StatusBadge status={record.status} /> : (value || '—')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

// ── Main Page ───────────────────────────────────────────────────
export default function LoginActivityPage() {
  const [records,    setRecords]    = useState<LoginRecord[]>([]);
  const [summary,    setSummary]    = useState<Summary>({ total: 0, successful: 0, failed: 0, today: 0 });
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 30, total: 0, totalPages: 0 });
  const [loading,    setLoading]    = useState(true);
  const [selected,   setSelected]   = useState<LoginRecord | null>(null);

  // Filters
  const [search,       setSearch]       = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter,   setRoleFilter]   = useState('');
  const [page,         setPage]         = useState(1);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await API.get('/platform/login-activity/summary');
      setSummary(res.data.data || { total: 0, successful: 0, failed: 0, today: 0 });
    } catch { /* ignored */ }
  }, []);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page',  String(page));
      params.set('limit', '30');
      if (statusFilter) params.set('status', statusFilter);
      if (roleFilter)   params.set('role',   roleFilter);
      if (search.trim()) params.set('search', search.trim());

      const res = await API.get(`/platform/login-activity?${params.toString()}`);
      setRecords(res.data.data || []);
      setPagination(res.data.pagination || { page: 1, limit: 30, total: 0, totalPages: 0 });
    } catch { /* handled by interceptor */ }
    finally { setLoading(false); }
  }, [page, statusFilter, roleFilter, search]);

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); fetchRecords(); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  // Immediate filter/page changes
  useEffect(() => { fetchRecords(); }, [page, statusFilter, roleFilter]);

  useEffect(() => { fetchSummary(); }, [fetchSummary]);

  // Reset page when filters change
  useEffect(() => { setPage(1); }, [statusFilter, roleFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Login Activity</h1>
        <p className="text-sm text-gray-500 mt-1">Monitor login activity across your FlowUp platform.</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <SummaryCard label="Total Logins"  value={summary.total}      color="text-white" />
        <SummaryCard label="Successful"    value={summary.successful} color="text-green-400" />
        <SummaryCard label="Failed"        value={summary.failed}     color="text-red-400" />
        <SummaryCard label="Today"         value={summary.today}      color="text-orange-400" />
      </div>

      {/* Filters + Search */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search account, restaurant, IP…"
          className="flex-1 px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white
                     placeholder-gray-500 text-sm focus:outline-none focus:border-orange-500"
        />

        {/* Status filter */}
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-gray-300
                     text-sm focus:outline-none focus:border-orange-500 sm:w-36"
        >
          <option value="">All Status</option>
          <option value="SUCCESS">Success</option>
          <option value="FAILED">Failed</option>
        </select>

        {/* Role filter */}
        <select
          value={roleFilter}
          onChange={e => setRoleFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-gray-300
                     text-sm focus:outline-none focus:border-orange-500 sm:w-44"
        >
          <option value="">All Roles</option>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="ADMIN">Restaurant Admin</option>
          <option value="WAITER">Waiter</option>
          <option value="CHEF">Chef</option>
          <option value="ASSISTANT">Assistant</option>
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-14 rounded-xl bg-gray-800 animate-pulse" />
          ))}
        </div>
      ) : records.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-4xl mb-3">🔐</p>
          <p className="text-gray-400 text-sm">
            {search || statusFilter || roleFilter
              ? 'No login records match your filters.'
              : 'No login activity recorded yet.'}
          </p>
          {(search || statusFilter || roleFilter) && (
            <button
              onClick={() => { setSearch(''); setStatusFilter(''); setRoleFilter(''); }}
              className="mt-3 text-sm text-orange-400 hover:text-orange-300"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[800px]">
            <thead>
              <tr className="text-left text-xs text-gray-500 uppercase tracking-wide border-b border-gray-800">
                <th className="pb-3 pr-4 font-medium">Date & Time</th>
                <th className="pb-3 pr-4 font-medium">Account</th>
                <th className="pb-3 pr-4 font-medium">Role</th>
                <th className="pb-3 pr-4 font-medium">Restaurant</th>
                <th className="pb-3 pr-4 font-medium">Status</th>
                <th className="pb-3 pr-4 font-medium">Device</th>
                <th className="pb-3 pr-4 font-medium">Browser</th>
                <th className="pb-3 pr-4 font-medium">OS</th>
                <th className="pb-3 font-medium">IP Address</th>
              </tr>
            </thead>
            <tbody>
              {records.map(r => (
                <tr
                  key={r._id}
                  onClick={() => setSelected(r)}
                  className="border-b border-gray-800/50 hover:bg-gray-800/40 cursor-pointer transition-colors"
                >
                  <td className="py-3 pr-4 text-gray-400 whitespace-nowrap text-xs">
                    {formatDateTime(r.loginAt)}
                  </td>
                  <td className="py-3 pr-4">
                    <span className="text-white font-medium truncate max-w-[160px] block">
                      {r.identifier || <span className="text-gray-600 italic">unknown</span>}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-gray-400 whitespace-nowrap text-xs">
                    {roleLabel(r.role)}
                  </td>
                  <td className="py-3 pr-4">
                    {r.restaurantName ? (
                      <span className="text-gray-300 text-xs">{r.restaurantName}</span>
                    ) : (
                      <span className="text-gray-600 text-xs italic">—</span>
                    )}
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge status={r.status} />
                    {r.status === 'FAILED' && r.failureReason && (
                      <p className="text-[10px] text-gray-600 mt-0.5 truncate max-w-[120px]">
                        {r.failureReason}
                      </p>
                    )}
                  </td>
                  <td className="py-3 pr-4 text-gray-400 text-xs whitespace-nowrap">
                    {DEVICE_ICON[r.deviceType] || '❓'} {r.deviceType}
                  </td>
                  <td className="py-3 pr-4 text-gray-400 text-xs whitespace-nowrap">
                    {r.browser || '—'}
                  </td>
                  <td className="py-3 pr-4 text-gray-400 text-xs whitespace-nowrap">
                    {r.operatingSystem || '—'}
                  </td>
                  <td className="py-3 text-gray-500 text-xs font-mono whitespace-nowrap">
                    {r.ipAddress || '—'}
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
            Showing {(pagination.page - 1) * pagination.limit + 1}–
            {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700
                         text-gray-300 text-xs disabled:opacity-40 hover:bg-gray-700 transition-colors"
            >
              Previous
            </button>
            <span className="text-xs text-gray-400">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <button
              onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
              disabled={page >= pagination.totalPages}
              className="px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700
                         text-gray-300 text-xs disabled:opacity-40 hover:bg-gray-700 transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Detail drawer */}
      {selected && <DetailDrawer record={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
