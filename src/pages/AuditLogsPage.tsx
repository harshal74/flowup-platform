import { useState, useEffect, useCallback } from 'react';
import API from '../services/api';

interface AuditEntry { _id: string; action: string; restaurantId: string; restaurantName: string; performedByEmail: string; reason: string; createdAt: string; }
interface Pagination { page: number; limit: number; total: number; totalPages: number; }

const actionStyle: Record<string, { label: string; color: string }> = {
  RESTAURANT_CREATED: { label: 'Created', color: 'bg-green-500/20 text-green-400' },
  RESTAURANT_SUSPENDED: { label: 'Suspended', color: 'bg-red-500/20 text-red-400' },
  RESTAURANT_REACTIVATED: { label: 'Reactivated', color: 'bg-blue-500/20 text-blue-400' },
};

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await API.get(`/platform/audit-logs?page=${page}&limit=20`);
      setLogs(res.data.data || []);
      setPagination(res.data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
    } catch { /* handled by interceptor */ }
    finally { setLoading(false); }
  }, [page]);

  useEffect(() => { fetch(); }, [fetch]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Audit Logs</h1>

      {loading ? (
        <div className="space-y-3">{[1,2,3,4,5].map(i=><div key={i} className="h-14 rounded-xl bg-gray-800 animate-pulse"/>)}</div>
      ) : logs.length === 0 ? (
        <p className="text-gray-500 text-sm py-12 text-center">No platform activity recorded yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 uppercase tracking-wide border-b border-gray-800">
                <th className="pb-3 pr-4">Date</th>
                <th className="pb-3 pr-4">Action</th>
                <th className="pb-3 pr-4">Restaurant</th>
                <th className="pb-3 pr-4">By</th>
                <th className="pb-3">Reason</th>
              </tr>
            </thead>
            <tbody>
              {logs.map(log => {
                const style = actionStyle[log.action] || { label: log.action, color: 'bg-gray-700 text-gray-300' };
                return (
                  <tr key={log._id} className="border-b border-gray-800/50">
                    <td className="py-3 pr-4 text-gray-400 whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                    <td className="py-3 pr-4"><span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${style.color}`}>{style.label}</span></td>
                    <td className="py-3 pr-4">
                      <span className="text-white">{log.restaurantName || '—'}</span>
                      <span className="text-gray-500 text-xs ml-2 font-mono">{log.restaurantId}</span>
                    </td>
                    <td className="py-3 pr-4 text-gray-400">{log.performedByEmail || '—'}</td>
                    <td className="py-3 text-gray-500 max-w-xs truncate">{log.reason || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-xs text-gray-500">Page {pagination.page} of {pagination.totalPages} ({pagination.total} entries)</p>
          <div className="flex gap-2">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 text-xs disabled:opacity-40">Previous</button>
            <button onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))} disabled={page >= pagination.totalPages} className="px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 text-xs disabled:opacity-40">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
