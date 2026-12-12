import { useState, useEffect, useCallback } from 'react';
import API from '../services/api';
import toast from 'react-hot-toast';
import CreateRestaurantModal from '../components/CreateRestaurantModal';
import RestaurantDetailModal from '../components/RestaurantDetailModal';
import SuspendModal from '../components/SuspendModal';

/** Restaurant logo for the platform list — falls back to initial-letter on error.
 *  Error state is isolated per row so one broken logo never affects others. */
function RestaurantLogoCell({ src, name }: { src?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);
  if (!src || failed) {
    return <span className="text-lg font-bold text-gray-500">{name.charAt(0)}</span>;
  }
  return (
    <img
      src={src}
      alt=""
      className="w-full h-full object-cover"
      onError={() => setFailed(true)}
    />
  );
}

// ── Expiry helpers (IST-aware) ──────────────────────────────────
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function isExpiredNow(isoString?: string | null): boolean {
  if (!isoString) return false;
  return new Date() >= new Date(isoString);
}

function isExpiringSoon(isoString?: string | null, days = 7): boolean {
  if (!isoString) return false;
  const exp = new Date(isoString).getTime();
  const now = Date.now();
  return exp > now && exp - now <= days * 24 * 60 * 60 * 1000;
}

/** Format stored UTC expiry to IST calendar date display string. */
function formatExpiryShort(isoString?: string | null): string {
  if (!isoString) return '';
  // Subtract 1ms from the exclusive-end instant to land inside the last valid IST day
  const d = new Date(new Date(isoString).getTime() - 1 + IST_OFFSET_MS);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

interface Restaurant {
  _id: string; restaurantId: string; restaurantName: string; restaurantLogo?: string;
  restaurantSlug?: string; shopOpen: boolean; totalTables: number; accountStatus?: string;
  suspendedAt?: string; suspensionReason?: string; expiresAt?: string | null;
  createdAt: string; updatedAt?: string;
}
interface Pagination { page: number; limit: number; total: number; totalPages: number; }

type StatusFilter = '' | 'ACTIVE' | 'SUSPENDED';
type SortBy = 'createdAt' | 'restaurantName' | 'totalTables' | 'expiresAt';
type SortOrder = 'asc' | 'desc';

export default function RestaurantsPage() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 12, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<StatusFilter>('');
  const [sortBy, setSortBy] = useState<SortBy>('createdAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(1);

  const [showCreate, setShowCreate] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<Restaurant | null>(null);

  const fetchRestaurants = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '12');
      params.set('sortBy', sortBy);
      params.set('sortOrder', sortOrder);
      if (search.trim()) params.set('search', search.trim());
      if (status) params.set('status', status);

      const res = await API.get(`/platform/restaurants?${params.toString()}`);
      setRestaurants(res.data.data || []);
      setPagination(res.data.pagination || { page: 1, limit: 12, total: 0, totalPages: 0 });
    } catch { toast.error('Failed to load restaurants'); }
    finally { setLoading(false); }
  }, [page, search, status, sortBy, sortOrder]);

  useEffect(() => { fetchRestaurants(); }, [fetchRestaurants]);

  // Reset page when filters change
  useEffect(() => { setPage(1); }, [search, status, sortBy, sortOrder]);

  const handleSuspend = async (restaurantId: string, reason: string) => {
    try {
      await API.patch(`/platform/restaurants/${restaurantId}/suspend`, { reason });
      toast.success('Restaurant suspended');
      setSuspendTarget(null);
      fetchRestaurants();
    } catch (err: any) { toast.error(err?.response?.data?.message || 'Failed to suspend'); }
  };

  const handleReactivate = async (r: Restaurant) => {
    if (!confirm(`Reactivate "${r.restaurantName}"?`)) return;
    try {
      await API.patch(`/platform/restaurants/${r.restaurantId}/reactivate`);
      toast.success('Restaurant reactivated');
      fetchRestaurants();
    } catch (err: any) { toast.error(err?.response?.data?.message || 'Failed to reactivate'); }
  };

  const statusBadge = (r: Restaurant) => {
    if (r.accountStatus === 'SUSPENDED') {
      return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/20 text-red-400">SUSPENDED</span>;
    }
    if (isExpiredNow(r.expiresAt)) {
      // accountStatus=ACTIVE but subscription expired — show EXPIRED in red
      return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/20 text-red-400">EXPIRED</span>;
    }
    return <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-500/20 text-green-400">ACTIVE</span>;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-white">Restaurants</h1>
        <button onClick={() => setShowCreate(true)} className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold transition-colors">
          + Create Restaurant
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col md:flex-row gap-3">
        <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, ID, email…"
          className="flex-1 px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-orange-500" />
        <select value={status} onChange={e => setStatus(e.target.value as StatusFilter)}
          className="px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 text-sm focus:outline-none focus:border-orange-500">
          <option value="">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
        <select value={`${sortBy}-${sortOrder}`} onChange={e => { const [f, o] = e.target.value.split('-'); setSortBy(f as SortBy); setSortOrder(o as SortOrder); }}
          className="px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 text-sm focus:outline-none focus:border-orange-500">
          <option value="createdAt-desc">Newest First</option>
          <option value="createdAt-asc">Oldest First</option>
          <option value="restaurantName-asc">Name A–Z</option>
          <option value="restaurantName-desc">Name Z–A</option>
          <option value="totalTables-desc">Most Tables</option>
          <option value="expiresAt-asc">Expiry: Nearest First</option>
        </select>
      </div>

      {/* Restaurant Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3,4,5,6].map(i => <div key={i} className="h-40 rounded-xl bg-gray-800 animate-pulse" />)}
        </div>
      ) : restaurants.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-400 mb-3">{search || status ? 'No restaurants match your filters.' : 'No restaurants onboarded yet.'}</p>
          {(search || status) && <button onClick={() => { setSearch(''); setStatus(''); }} className="text-sm text-orange-400 hover:text-orange-300">Clear filters</button>}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {restaurants.map(r => (
            <div key={r._id} className="p-4 rounded-xl bg-gray-800 border border-gray-700 flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-gray-700 flex items-center justify-center shrink-0 overflow-hidden">
                    {r.restaurantLogo ? <RestaurantLogoCell src={r.restaurantLogo} name={r.restaurantName} /> : <span className="text-lg font-bold text-gray-500">{r.restaurantName.charAt(0)}</span>}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">{r.restaurantName}</p>
                    <p className="text-xs text-gray-500 font-mono">{r.restaurantId}</p>
                    {r.restaurantSlug && <p className="text-xs text-orange-400/70 font-mono">/restaurant/{r.restaurantSlug}</p>}
                  </div>
                </div>
                {statusBadge(r)}
              </div>
              <div className="flex items-center gap-4 text-xs text-gray-400">
                <span>{r.totalTables} tables</span>
                <span>{r.shopOpen ? '🟢 Open' : '🔴 Closed'}</span>
                <span>{new Date(r.createdAt).toLocaleDateString()}</span>
              </div>
              {/* Expiry badge row */}
              <div className="flex items-center gap-2 flex-wrap">
                {isExpiredNow(r.expiresAt) ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-400 uppercase tracking-wide">
                    EXPIRED
                  </span>
                ) : isExpiringSoon(r.expiresAt) ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400">
                    ⚠ Exp: {formatExpiryShort(r.expiresAt)}
                  </span>
                ) : r.expiresAt ? (
                  <span className="text-[10px] text-gray-500">Exp: {formatExpiryShort(r.expiresAt)}</span>
                ) : (
                  <span className="text-[10px] text-gray-600">No expiry</span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-auto pt-2 border-t border-gray-700/50">
                <button onClick={() => setDetailId(r.restaurantId)} className="px-3 py-1.5 rounded-lg bg-gray-700 text-gray-300 hover:text-white text-xs font-medium transition-colors">Details</button>
                {r.accountStatus === 'SUSPENDED' ? (
                  <button
                    onClick={() => !isExpiredNow(r.expiresAt) && handleReactivate(r)}
                    disabled={isExpiredNow(r.expiresAt)}
                    title={isExpiredNow(r.expiresAt) ? 'Clear or extend expiry before reactivating' : undefined}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      isExpiredNow(r.expiresAt)
                        ? 'bg-gray-700/50 text-gray-500 cursor-not-allowed'
                        : 'bg-blue-500/20 text-blue-400 hover:bg-blue-500/30'
                    }`}
                  >
                    {isExpiredNow(r.expiresAt) ? 'Fix Expiry First' : 'Reactivate'}
                  </button>
                ) : (
                  <button onClick={() => setSuspendTarget(r)} className="px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 text-xs font-medium transition-colors">Suspend</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-4">
          <p className="text-xs text-gray-500">
            Showing {(pagination.page - 1) * pagination.limit + 1}–{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
          </p>
          <div className="flex items-center gap-2">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 text-xs disabled:opacity-40">Previous</button>
            <span className="text-xs text-gray-400">Page {pagination.page} of {pagination.totalPages}</span>
            <button onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))} disabled={page >= pagination.totalPages} className="px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 text-xs disabled:opacity-40">Next</button>
          </div>
        </div>
      )}

      {/* Modals */}
      {showCreate && <CreateRestaurantModal onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); fetchRestaurants(); }} />}
      {detailId && <RestaurantDetailModal restaurantId={detailId} onClose={() => setDetailId(null)} />}
      {suspendTarget && <SuspendModal restaurant={suspendTarget} onClose={() => setSuspendTarget(null)} onConfirm={handleSuspend} />}
    </div>
  );
}
