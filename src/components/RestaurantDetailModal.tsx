import { useState, useEffect } from 'react';
import API from '../services/api';
import toast from 'react-hot-toast';

interface Props { restaurantId: string; onClose: () => void; }

const CUSTOMER_BASE = (import.meta.env.VITE_CUSTOMER_URL as string) || 'https://order.flowup.in';

export default function RestaurantDetailModal({ restaurantId, onClose }: Props) {
  const [data, setData] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Slug editing state
  const [editingSlug, setEditingSlug] = useState(false);
  const [slugInput, setSlugInput] = useState('');
  const [slugSaving, setSlugSaving] = useState(false);
  const [confirmSlug, setConfirmSlug] = useState(false);

  const fetchDetail = async () => {
    try {
      const [detailRes, statsRes] = await Promise.all([
        API.get(`/platform/restaurants/${restaurantId}`),
        API.get(`/platform/restaurants/${restaurantId}/stats`),
      ]);
      setData(detailRes.data.data);
      setStats(statsRes.data.data);
    } catch { /* handled */ }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchDetail(); }, [restaurantId]);

  const s = data?.settings;
  const a = data?.admin;
  const currentSlug = s?.restaurantSlug || '';
  const publicUrl = currentSlug ? `${CUSTOMER_BASE}/restaurant/${currentSlug}` : '';

  const handleStartEditSlug = () => {
    setSlugInput(currentSlug);
    setEditingSlug(true);
    setConfirmSlug(false);
  };

  const handleSlugSave = async () => {
    const normalized = slugInput.trim().toLowerCase();
    if (!normalized) { toast.error('Slug cannot be empty'); return; }
    if (normalized === currentSlug) { setEditingSlug(false); return; }

    // Show confirmation first
    if (!confirmSlug) { setConfirmSlug(true); return; }

    setSlugSaving(true);
    try {
      await API.patch(`/platform/restaurants/${restaurantId}/slug`, { restaurantSlug: normalized });
      toast.success('Slug updated successfully');
      setEditingSlug(false);
      setConfirmSlug(false);
      // Refresh data
      setLoading(true);
      await fetchDetail();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update slug');
    } finally { setSlugSaving(false); }
  };

  const copyUrl = () => {
    if (publicUrl) {
      navigator.clipboard.writeText(publicUrl);
      toast.success('Public URL copied!');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-gray-900 rounded-2xl border border-gray-700" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-gray-700">
          <h2 className="text-lg font-bold text-white">Restaurant Details</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>

        {loading ? (
          <div className="p-8 space-y-3">{[1,2,3].map(i=><div key={i} className="h-6 rounded bg-gray-800 animate-pulse"/>)}</div>
        ) : !s ? (
          <p className="p-8 text-gray-500">Restaurant not found.</p>
        ) : (
          <div className="p-5 space-y-6">
            {/* Restaurant Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <Field label="Restaurant Name" value={s.restaurantName} />
              <Field label="Restaurant ID" value={s.restaurantId} mono />
              <Field label="Account Status" value={s.accountStatus || 'ACTIVE'} badge={(s.accountStatus === 'SUSPENDED') ? 'red' : 'green'} />
              <Field label="Shop" value={s.shopOpen ? 'Open' : 'Closed'} />
              <Field label="Tables" value={s.totalTables} />
              <Field label="Created" value={new Date(s.createdAt).toLocaleDateString()} />
              {s.address && <Field label="Address" value={s.address} full />}
              {s.whatsappNumber && <Field label="WhatsApp" value={s.whatsappNumber} />}
              {s.contactNumber && <Field label="Contact" value={s.contactNumber} />}
              {s.email && <Field label="Email" value={s.email} />}
              {s.suspensionReason && <Field label="Suspension Reason" value={s.suspensionReason} full />}
            </div>

            {/* Public URL / Slug Section */}
            <div className="p-4 rounded-xl bg-gray-800 border border-gray-700 space-y-3">
              <h3 className="text-xs text-gray-500 uppercase tracking-wide">Public URL</h3>

              {!editingSlug ? (
                <>
                  {currentSlug ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <code className="text-sm text-orange-400 font-mono bg-gray-900 px-2 py-1 rounded">{publicUrl}</code>
                      <button onClick={copyUrl} className="px-2 py-1 rounded-lg bg-gray-700 text-gray-300 hover:text-white text-xs">Copy</button>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">No public slug configured.</p>
                  )}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">Slug: <code className="text-gray-400">{currentSlug || '—'}</code></span>
                    <button onClick={handleStartEditSlug} className="px-2 py-1 rounded-lg bg-orange-500/20 text-orange-400 hover:bg-orange-500/30 text-xs font-medium">
                      Change Slug
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-gray-400 block mb-1">Public URL Slug</label>
                    <input
                      type="text" value={slugInput}
                      onChange={e => { setSlugInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')); setConfirmSlug(false); }}
                      className="w-full px-3 py-2 rounded-lg bg-gray-900 border border-gray-600 text-white text-sm font-mono focus:outline-none focus:border-orange-500"
                      placeholder="abc-cafe"
                    />
                    <p className="text-xs text-gray-600 mt-1">Lowercase letters, numbers, hyphens only.</p>
                  </div>

                  {confirmSlug && (
                    <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-400">
                      Changing the public URL will make the old URL unavailable. Existing orders, payments, and restaurant data remain unchanged.
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button onClick={() => { setEditingSlug(false); setConfirmSlug(false); }} className="px-3 py-1.5 rounded-lg bg-gray-700 text-gray-300 text-xs">Cancel</button>
                    <button onClick={handleSlugSave} disabled={slugSaving || !slugInput.trim()}
                      className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold disabled:opacity-50">
                      {slugSaving ? 'Saving…' : confirmSlug ? 'Confirm Change' : 'Save'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Admin Info */}
            {a && (
              <div>
                <h3 className="text-xs text-gray-500 uppercase tracking-wide mb-2">Admin</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <Field label="Name" value={a.name} />
                  <Field label="Email" value={a.email} />
                  <Field label="Mobile" value={a.mobile} />
                  <Field label="Status" value={a.isActive ? 'Active' : 'Inactive'} badge={a.isActive ? 'green' : 'red'} />
                </div>
              </div>
            )}

            {/* Stats */}
            {stats && (
              <div>
                <h3 className="text-xs text-gray-500 uppercase tracking-wide mb-2">Usage Statistics</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <StatCard label="Total Orders" value={stats.totalOrders} />
                  <StatCard label="Today's Orders" value={stats.todayOrders} />
                  <StatCard label="Customers" value={stats.totalCustomers} />
                  <StatCard label="Staff" value={stats.totalStaff} />
                  <StatCard label="Menu Items" value={stats.totalMenuItems} />
                  <StatCard label="Revenue" value={`₹${(stats.totalRevenue || 0).toLocaleString()}`} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, mono, badge, full }: { label: string; value: any; mono?: boolean; badge?: 'green' | 'red'; full?: boolean }) {
  return (
    <div className={full ? 'sm:col-span-2' : ''}>
      <p className="text-xs text-gray-500">{label}</p>
      {badge ? (
        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-xs font-semibold ${badge === 'green' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>{value}</span>
      ) : (
        <p className={`text-white mt-0.5 ${mono ? 'font-mono text-xs' : ''}`}>{value || '—'}</p>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: any }) {
  return (
    <div className="p-3 rounded-lg bg-gray-800 border border-gray-700/50">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-lg font-bold text-white mt-0.5">{value}</p>
    </div>
  );
}
