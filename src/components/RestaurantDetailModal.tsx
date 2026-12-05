import { useState, useEffect } from 'react';
import API from '../services/api';
import toast from 'react-hot-toast';

interface Props { restaurantId: string; onClose: () => void; }

const CUSTOMER_BASE = (import.meta.env.VITE_CUSTOMER_URL as string) || 'https://order.flowup.in';

/** Returns today's date as a YYYY-MM-DD string in IST. */
function todayISTString(): string {
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const nowIST = new Date(Date.now() + IST_OFFSET_MS);
  const y = nowIST.getUTCFullYear();
  const m = String(nowIST.getUTCMonth() + 1).padStart(2, '0');
  const d = String(nowIST.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Format a UTC Date (from MongoDB) as an IST calendar date for display. */
function formatExpiryDisplay(isoString: string | null): string {
  if (!isoString) return 'No expiry';
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  // The stored UTC instant is the start of the next IST day.
  // To show the admin-intended calendar date we subtract 1 ms to land inside the last IST day.
  const d = new Date(new Date(isoString).getTime() - 1 + IST_OFFSET_MS);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** Convert stored UTC ISO string back to the YYYY-MM-DD date the admin originally selected. */
function expiryToDateInput(isoString: string | null): string {
  if (!isoString) return '';
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const d = new Date(new Date(isoString).getTime() - 1 + IST_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Returns true if the stored expiresAt UTC instant is now in the past. */
function isExpiredNow(isoString: string | null): boolean {
  if (!isoString) return false;
  return new Date() >= new Date(isoString);
}

/** Returns true if expiry is within the next N calendar days. */
function isExpiringSoon(isoString: string | null, days = 7): boolean {
  if (!isoString) return false;
  const exp = new Date(isoString).getTime();
  const now = Date.now();
  return exp > now && exp - now <= days * 24 * 60 * 60 * 1000;
}

export default function RestaurantDetailModal({ restaurantId, onClose }: Props) {
  const [data, setData] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Slug editing state
  const [editingSlug, setEditingSlug] = useState(false);
  const [slugInput, setSlugInput] = useState('');
  const [slugSaving, setSlugSaving] = useState(false);
  const [confirmSlug, setConfirmSlug] = useState(false);

  // Expiry editing state
  const [editingExpiry, setEditingExpiry]   = useState(false);
  const [expiryInput,   setExpiryInput]     = useState('');
  const [expirySaving,  setExpirySaving]    = useState(false);
  const [expiryError,   setExpiryError]     = useState<string | null>(null);

  // Subscription amount editing state
  const [editingSubscription, setEditingSubscription] = useState(false);
  const [subscriptionInput,   setSubscriptionInput]   = useState('');
  const [subscriptionSaving,  setSubscriptionSaving]  = useState(false);
  const [subscriptionError,   setSubscriptionError]   = useState<string | null>(null);

  // Admin password reset state
  const [showPasswordReset,   setShowPasswordReset]   = useState(false);
  const [pwNew,               setPwNew]               = useState('');
  const [pwConfirm,           setPwConfirm]           = useState('');
  const [pwShowNew,           setPwShowNew]           = useState(false);
  const [pwShowConfirm,       setPwShowConfirm]       = useState(false);
  const [pwSaving,            setPwSaving]            = useState(false);
  const [pwError,             setPwError]             = useState<string | null>(null);

  // Razorpay configuration state
  const [editingRazorpay,       setEditingRazorpay]       = useState(false);
  const [rzpKeyId,              setRzpKeyId]              = useState('');
  const [rzpKeySecret,          setRzpKeySecret]          = useState('');
  const [rzpWebhookSecret,      setRzpWebhookSecret]      = useState('');
  const [rzpSaving,             setRzpSaving]             = useState(false);
  const [rzpError,              setRzpError]              = useState<string | null>(null);
  const [rzpShowSecret,         setRzpShowSecret]         = useState(false);
  const [rzpShowWebhook,        setRzpShowWebhook]        = useState(false);
  const [rzpConfirmRemove,      setRzpConfirmRemove]      = useState(false);

  const fetchDetail = async () => {    try {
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

  // ── Subscription amount handlers ────────────────────────────────
  const handleStartEditSubscription = () => {
    setSubscriptionInput(String(s?.subscriptionAmount ?? 0));
    setSubscriptionError(null);
    setEditingSubscription(true);
  };

  const handleSubscriptionSave = async () => {
    setSubscriptionError(null);
    const n = Number(subscriptionInput);
    if (subscriptionInput === '' || isNaN(n) || !isFinite(n)) {
      setSubscriptionError('Subscription amount must be a valid number.');
      return;
    }
    if (n < 0) {
      setSubscriptionError('Subscription amount cannot be negative.');
      return;
    }
    setSubscriptionSaving(true);
    try {
      await API.patch(`/platform/restaurants/${restaurantId}/subscription`, { subscriptionAmount: n });
      toast.success('Subscription amount updated');
      setEditingSubscription(false);
      setLoading(true);
      await fetchDetail();
    } catch (err: any) {
      setSubscriptionError(err?.response?.data?.message || 'Failed to update subscription amount');
    } finally {
      setSubscriptionSaving(false);
    }
  };

  // ── Admin password reset handlers ──────────────────────────────
  const handleOpenPasswordReset = () => {
    setPwNew(''); setPwConfirm('');
    setPwShowNew(false); setPwShowConfirm(false);
    setPwError(null);
    setShowPasswordReset(true);
  };

  const handlePasswordReset = async () => {
    setPwError(null);
    const trimmedNew     = pwNew.trim();
    const trimmedConfirm = pwConfirm.trim();
    if (!trimmedNew) { setPwError('New password is required.'); return; }
    if (trimmedNew.length < 8) { setPwError('Password must be at least 8 characters.'); return; }
    if (trimmedNew.length > 128) { setPwError('Password must be 128 characters or fewer.'); return; }
    if (trimmedNew !== trimmedConfirm) { setPwError('Passwords do not match.'); return; }

    setPwSaving(true);
    try {
      await API.patch(`/platform/restaurants/${restaurantId}/admin/reset-password`, {
        newPassword: trimmedNew,
      });
      toast.success('Admin password reset successfully.');
      setShowPasswordReset(false);
    } catch (err: any) {
      setPwError(err?.response?.data?.message || 'Failed to reset password.');
    } finally {
      setPwSaving(false);
    }
  };

  const handleClosePasswordReset = () => {
    if (pwSaving) return;
    setShowPasswordReset(false);
    setPwNew(''); setPwConfirm(''); setPwError(null);
  };

  // ── Razorpay handlers ───────────────────────────────────────────
  const handleOpenRazorpay = () => {
    setRzpKeyId(s?.razorpayKeyId || '');
    setRzpKeySecret('');
    setRzpWebhookSecret('');
    setRzpError(null);
    setRzpShowSecret(false);
    setRzpShowWebhook(false);
    setRzpConfirmRemove(false);
    setEditingRazorpay(true);
  };

  const handleRazorpaySave = async () => {
    setRzpError(null);
    // Validate Key ID format if provided
    if (rzpKeyId && !rzpKeyId.startsWith('rzp_')) {
      setRzpError("Key ID must start with 'rzp_' (e.g. rzp_test_xxx or rzp_live_xxx).");
      return;
    }
    // Build payload — only include fields that were filled in
    const payload: Record<string, string | null> = {};
    if (rzpKeyId !== (s?.razorpayKeyId || '')) payload.razorpayKeyId = rzpKeyId || null;
    if (rzpKeySecret.trim())      payload.razorpayKeySecret      = rzpKeySecret.trim();
    if (rzpWebhookSecret.trim())  payload.razorpayWebhookSecret  = rzpWebhookSecret.trim();
    if (Object.keys(payload).length === 0) { setEditingRazorpay(false); return; }

    setRzpSaving(true);
    try {
      await API.patch(`/platform/restaurants/${restaurantId}/razorpay`, payload);
      toast.success('Razorpay configuration saved.');
      setEditingRazorpay(false);
      setLoading(true);
      await fetchDetail();
    } catch (err: any) {
      setRzpError(err?.response?.data?.message || 'Failed to save Razorpay configuration.');
    } finally {
      setRzpSaving(false);
    }
  };

  const handleRazorpayRemove = async () => {
    if (!rzpConfirmRemove) { setRzpConfirmRemove(true); return; }
    setRzpSaving(true);
    setRzpError(null);
    try {
      await API.patch(`/platform/restaurants/${restaurantId}/razorpay`, {
        razorpayKeyId: null,
        razorpayKeySecret: null,
        razorpayWebhookSecret: null,
      });
      toast.success('Razorpay credentials removed. Online payment disabled for this restaurant.');
      setEditingRazorpay(false);
      setRzpConfirmRemove(false);
      setLoading(true);
      await fetchDetail();
    } catch (err: any) {
      setRzpError(err?.response?.data?.message || 'Failed to remove Razorpay credentials.');
    } finally {
      setRzpSaving(false);
    }
  };

  // ── Expiry handlers ─────────────────────────────────────────────
  const handleStartEditExpiry = () => {
    setExpiryInput(expiryToDateInput(s?.expiresAt || null));
    setExpiryError(null);
    setEditingExpiry(true);
  };

  const handleExpirySave = async () => {
    setExpiryError(null);

    // Validate client-side before hitting backend
    if (expiryInput) {
      const today = todayISTString();
      if (expiryInput <= today) {
        setExpiryError(`Date must be after today (${today}). Same-day expiry is not allowed.`);
        return;
      }
    }

    setExpirySaving(true);
    try {
      // Send YYYY-MM-DD string (or null) — backend converts to IST-aware UTC instant
      await API.patch(`/platform/restaurants/${restaurantId}/expiry`, {
        expiresAt: expiryInput || null,
      });
      toast.success(expiryInput ? `Expiry set to ${expiryInput}` : 'Expiry cleared');
      setEditingExpiry(false);
      setLoading(true);
      await fetchDetail();
    } catch (err: any) {
      setExpiryError(err?.response?.data?.message || 'Failed to update expiry');
    } finally {
      setExpirySaving(false);
    }
  };

  return (<>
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
              {/* Expiry inline field */}
              <div>
                <p className="text-xs text-gray-500">Subscription Expiry</p>
                {isExpiredNow(s.expiresAt) ? (
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-500/20 text-red-400">
                    EXPIRED ({formatExpiryDisplay(s.expiresAt)})
                  </span>
                ) : isExpiringSoon(s.expiresAt) ? (
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-400">
                    EXPIRING SOON — {formatExpiryDisplay(s.expiresAt)}
                  </span>
                ) : s.expiresAt ? (
                  <p className="text-white mt-0.5 text-sm">{formatExpiryDisplay(s.expiresAt)}</p>
                ) : (
                  <p className="text-gray-500 mt-0.5 text-sm">No expiry</p>
                )}
              </div>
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

            {/* ── Expiry Date Section ────────────────────────────────── */}
            <div className="p-4 rounded-xl bg-gray-800 border border-gray-700 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs text-gray-500 uppercase tracking-wide">Subscription Expiry</h3>
                {isExpiredNow(s.expiresAt) && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-400 uppercase tracking-wide">
                    Expired
                  </span>
                )}
                {!isExpiredNow(s.expiresAt) && isExpiringSoon(s.expiresAt) && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 uppercase tracking-wide">
                    Expiring Soon
                  </span>
                )}
              </div>

              {!editingExpiry ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    {s.expiresAt ? (
                      <p className={`text-sm font-semibold ${isExpiredNow(s.expiresAt) ? 'text-red-400' : isExpiringSoon(s.expiresAt) ? 'text-amber-400' : 'text-white'}`}>
                        {formatExpiryDisplay(s.expiresAt)}
                      </p>
                    ) : (
                      <p className="text-sm text-gray-500">No expiry set — restaurant remains active indefinitely.</p>
                    )}
                    <button
                      onClick={handleStartEditExpiry}
                      className="px-2 py-1 rounded-lg bg-orange-500/20 text-orange-400 hover:bg-orange-500/30 text-xs font-medium"
                    >
                      {s.expiresAt ? 'Change' : 'Set Expiry'}
                    </button>
                  </div>
                  {isExpiredNow(s.expiresAt) && (
                    <p className="text-xs text-red-400/80">
                      This restaurant is expired. Extend or clear the expiry date to restore access.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-gray-400 block mb-1">
                      Expiry Date <span className="text-gray-600">(IST calendar date)</span>
                    </label>
                    <input
                      type="date"
                      value={expiryInput}
                      min={(() => {
                        // min = tomorrow in IST
                        const today = todayISTString();
                        const [y, m, d] = today.split('-').map(Number);
                        const tomorrow = new Date(Date.UTC(y, m - 1, d + 1));
                        return `${tomorrow.getUTCFullYear()}-${String(tomorrow.getUTCMonth() + 1).padStart(2, '0')}-${String(tomorrow.getUTCDate()).padStart(2, '0')}`;
                      })()}
                      onChange={e => { setExpiryInput(e.target.value); setExpiryError(null); }}
                      className="w-full px-3 py-2 rounded-lg bg-gray-900 border border-gray-600 text-white text-sm focus:outline-none focus:border-orange-500"
                    />
                    <p className="text-xs text-gray-600 mt-1">
                      Restaurant remains active through the entire selected calendar day (IST).
                      Access is blocked from midnight IST of the following day.
                    </p>
                  </div>

                  {expiryError && (
                    <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 px-3 py-2 rounded-lg">
                      {expiryError}
                    </p>
                  )}

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => { setEditingExpiry(false); setExpiryError(null); }}
                      className="px-3 py-1.5 rounded-lg bg-gray-700 text-gray-300 text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleExpirySave}
                      disabled={expirySaving}
                      className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {expirySaving ? 'Saving…' : expiryInput ? 'Save Expiry' : 'Confirm Save'}
                    </button>
                    {/* Clear expiry button — only shown when expiry is currently set */}
                    {s.expiresAt && (
                      <button
                        onClick={async () => {
                          setExpiryInput('');
                          setExpiryError(null);
                          setExpirySaving(true);
                          try {
                            await API.patch(`/platform/restaurants/${restaurantId}/expiry`, { expiresAt: null });
                            toast.success('Expiry cleared — restaurant has no expiry');
                            setEditingExpiry(false);
                            setLoading(true);
                            await fetchDetail();
                          } catch (err: any) {
                            setExpiryError(err?.response?.data?.message || 'Failed to clear expiry');
                          } finally { setExpirySaving(false); }
                        }}
                        disabled={expirySaving}
                        className="px-3 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-300 hover:text-white text-xs disabled:opacity-50"
                      >
                        Clear Expiry
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* ── Subscription Amount Section ──────────────────────── */}
            <div className="p-4 rounded-xl bg-gray-800 border border-gray-700 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs text-gray-500 uppercase tracking-wide">Subscription Amount</h3>
                <span className="text-[10px] text-gray-600 italic">Platform private</span>
              </div>

              {!editingSubscription ? (
                <div className="flex items-center gap-3">
                  <p className="text-xl font-bold text-orange-400">
                    ₹{(s?.subscriptionAmount ?? 0).toLocaleString('en-IN')}
                    <span className="text-xs text-gray-500 font-normal ml-1">/ month</span>
                  </p>
                  <button
                    onClick={handleStartEditSubscription}
                    className="px-2 py-1 rounded-lg bg-orange-500/20 text-orange-400 hover:bg-orange-500/30 text-xs font-medium"
                  >
                    {(s?.subscriptionAmount ?? 0) > 0 ? 'Change' : 'Set Amount'}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-semibold pointer-events-none">₹</span>
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={subscriptionInput}
                      onChange={e => { setSubscriptionInput(e.target.value); setSubscriptionError(null); }}
                      className="w-full pl-8 pr-4 py-2 rounded-lg bg-gray-900 border border-gray-600 text-white text-sm focus:outline-none focus:border-orange-500"
                      placeholder="e.g. 999"
                      autoFocus
                    />
                  </div>
                  {subscriptionError && (
                    <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 px-3 py-2 rounded-lg">
                      {subscriptionError}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button onClick={() => { setEditingSubscription(false); setSubscriptionError(null); }} className="px-3 py-1.5 rounded-lg bg-gray-700 text-gray-300 text-xs">Cancel</button>
                    <button onClick={handleSubscriptionSave} disabled={subscriptionSaving} className="px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold disabled:opacity-50">
                      {subscriptionSaving ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ── Razorpay Configuration Section ──────────────────── */}
            <div className="p-4 rounded-xl bg-gray-800 border border-gray-700 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs text-gray-500 uppercase tracking-wide">Payment — Razorpay</h3>
                <span className="text-[10px] text-gray-600 italic">Credentials never shown</span>
              </div>

              {!editingRazorpay ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-gray-500">Key ID</p>
                      <p className={`mt-0.5 font-mono text-xs ${s?.razorpayKeyId ? 'text-white' : 'text-gray-500'}`}>
                        {s?.razorpayKeyId || '— not set'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Key Secret</p>
                      <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-xs font-semibold ${s?.razorpayKeySecretSet ? 'bg-green-500/20 text-green-400' : 'bg-gray-700 text-gray-500'}`}>
                        {s?.razorpayKeySecretSet ? '✓ Configured' : '— not set'}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Webhook Secret</p>
                      <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-xs font-semibold ${s?.razorpayWebhookSecretSet ? 'bg-green-500/20 text-green-400' : 'bg-gray-700 text-gray-500'}`}>
                        {s?.razorpayWebhookSecretSet ? '✓ Configured' : '— not set'}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Online Payment</p>
                      <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-xs font-semibold ${s?.onlinePaymentEnabled ? 'bg-green-500/20 text-green-400' : 'bg-gray-700 text-gray-500'}`}>
                        {s?.onlinePaymentEnabled ? '✓ Enabled' : '— disabled'}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={handleOpenRazorpay}
                    className="px-3 py-1.5 rounded-lg bg-orange-500/20 text-orange-400 hover:bg-orange-500/30 text-xs font-medium transition-colors"
                  >
                    {s?.razorpayKeyId ? 'Update Credentials' : 'Configure Razorpay'}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-gray-500">
                    Leave a secret field blank to keep the existing value. Enter a new value to replace it. Set to null/empty explicitly to clear.
                  </p>

                  {/* Key ID */}
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Razorpay Key ID</label>
                    <input
                      type="text"
                      value={rzpKeyId}
                      onChange={e => { setRzpKeyId(e.target.value.trim()); setRzpError(null); }}
                      placeholder="rzp_test_xxx or rzp_live_xxx"
                      className="w-full px-3 py-2 rounded-lg bg-gray-900 border border-gray-600 text-white text-sm font-mono focus:outline-none focus:border-orange-500 placeholder-gray-600"
                    />
                    <p className="text-xs text-gray-600 mt-1">Not a secret — displayed in Key ID field. Clear to disable online payment.</p>
                  </div>

                  {/* Key Secret */}
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      Razorpay Key Secret
                      {s?.razorpayKeySecretSet && <span className="ml-2 text-green-400 font-normal">(currently configured — blank = keep)</span>}
                    </label>
                    <div className="relative">
                      <input
                        type={rzpShowSecret ? 'text' : 'password'}
                        value={rzpKeySecret}
                        onChange={e => { setRzpKeySecret(e.target.value); setRzpError(null); }}
                        placeholder={s?.razorpayKeySecretSet ? '(leave blank to keep existing)' : 'Enter Key Secret'}
                        autoComplete="new-password"
                        className="w-full px-3 py-2 pr-16 rounded-lg bg-gray-900 border border-gray-600 text-white text-sm font-mono focus:outline-none focus:border-orange-500 placeholder-gray-600"
                      />
                      <button type="button" tabIndex={-1}
                        onClick={() => setRzpShowSecret(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-xs">
                        {rzpShowSecret ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <p className="text-xs text-gray-600 mt-1">Encrypted with AES-256-GCM. Never returned by any API.</p>
                  </div>

                  {/* Webhook Secret */}
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">
                      Razorpay Webhook Secret
                      {s?.razorpayWebhookSecretSet && <span className="ml-2 text-green-400 font-normal">(currently configured — blank = keep)</span>}
                    </label>
                    <div className="relative">
                      <input
                        type={rzpShowWebhook ? 'text' : 'password'}
                        value={rzpWebhookSecret}
                        onChange={e => { setRzpWebhookSecret(e.target.value); setRzpError(null); }}
                        placeholder={s?.razorpayWebhookSecretSet ? '(leave blank to keep existing)' : 'Enter Webhook Secret'}
                        autoComplete="new-password"
                        className="w-full px-3 py-2 pr-16 rounded-lg bg-gray-900 border border-gray-600 text-white text-sm font-mono focus:outline-none focus:border-orange-500 placeholder-gray-600"
                      />
                      <button type="button" tabIndex={-1}
                        onClick={() => setRzpShowWebhook(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-xs">
                        {rzpShowWebhook ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <p className="text-xs text-gray-600 mt-1">Set in Razorpay Dashboard → Webhooks. Required for server-to-server verification.</p>
                  </div>

                  {rzpError && (
                    <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 px-3 py-2 rounded-lg">
                      {rzpError}
                    </p>
                  )}

                  {rzpConfirmRemove && (
                    <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/30 px-3 py-2 rounded-lg">
                      ⚠️ This will remove ALL Razorpay credentials and disable online payment for this restaurant. Click Remove again to confirm.
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button onClick={() => { setEditingRazorpay(false); setRzpConfirmRemove(false); setRzpError(null); }}
                      disabled={rzpSaving}
                      className="px-3 py-2 rounded-xl bg-gray-700 border border-gray-600 text-gray-300 hover:bg-gray-600 text-sm disabled:opacity-40">
                      Cancel
                    </button>
                    <button onClick={handleRazorpaySave} disabled={rzpSaving}
                      className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold text-sm disabled:opacity-50 transition-colors">
                      {rzpSaving ? 'Saving…' : 'Save'}
                    </button>
                    {(s?.razorpayKeyId || s?.razorpayKeySecretSet) && (
                      <button onClick={handleRazorpayRemove} disabled={rzpSaving}
                        className={`px-3 py-2 rounded-xl text-sm font-medium disabled:opacity-50 transition-colors ${rzpConfirmRemove ? 'bg-red-500 hover:bg-red-600 text-white' : 'bg-red-500/20 text-red-400 hover:bg-red-500/30'}`}>
                        {rzpSaving ? '…' : rzpConfirmRemove ? '⚠️ Confirm Remove' : 'Remove'}
                      </button>
                    )}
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

            {/* ── Admin Password Reset ──────────────────────────── */}
            {a && (
              <div className="p-4 rounded-xl bg-gray-800 border border-gray-700 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs text-gray-500 uppercase tracking-wide">Admin Password</h3>
                  <span className="text-[10px] text-gray-600 italic">Never displayed</span>
                </div>
                <div className="flex items-center gap-3">
                  <p className="text-sm text-gray-400">Password is securely stored. You can set a new password for this admin.</p>
                  <button
                    onClick={handleOpenPasswordReset}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 text-xs font-semibold transition-colors"
                  >
                    Reset Password
                  </button>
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

    {/* ── Admin Password Reset Overlay Modal ──────────────────── */}
    {showPasswordReset && (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        onClick={handleClosePasswordReset}>
        <div className="w-full max-w-md bg-gray-900 rounded-2xl border border-gray-700 shadow-2xl p-6 space-y-5"
          onClick={e => e.stopPropagation()}>
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-base">Reset Admin Password</h3>
            <button onClick={handleClosePasswordReset} disabled={pwSaving}
              className="text-gray-400 hover:text-white text-xl leading-none disabled:opacity-40">&times;</button>
          </div>

          <p className="text-sm text-gray-400">
            You are about to set a new password for the restaurant administrator.
            The existing password is not shown and will be replaced.
          </p>

          {/* New Password */}
          <div>
            <label className="block text-xs text-gray-400 mb-1">New Password <span className="text-red-400">*</span></label>
            <div className="relative">
              <input
                type={pwShowNew ? 'text' : 'password'}
                value={pwNew}
                onChange={e => { setPwNew(e.target.value); setPwError(null); }}
                placeholder="Minimum 8 characters"
                maxLength={128}
                className="w-full px-3 py-2.5 pr-10 rounded-lg bg-gray-800 border border-gray-600 text-white text-sm focus:outline-none focus:border-orange-500 placeholder-gray-600"
                autoFocus
              />
              <button type="button" tabIndex={-1}
                onClick={() => setPwShowNew(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-xs">
                {pwShowNew ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div>
            <label className="block text-xs text-gray-400 mb-1">Confirm New Password <span className="text-red-400">*</span></label>
            <div className="relative">
              <input
                type={pwShowConfirm ? 'text' : 'password'}
                value={pwConfirm}
                onChange={e => { setPwConfirm(e.target.value); setPwError(null); }}
                placeholder="Re-enter password"
                maxLength={128}
                className="w-full px-3 py-2.5 pr-10 rounded-lg bg-gray-800 border border-gray-600 text-white text-sm focus:outline-none focus:border-orange-500 placeholder-gray-600"
              />
              <button type="button" tabIndex={-1}
                onClick={() => setPwShowConfirm(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 text-xs">
                {pwShowConfirm ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {/* Error */}
          {pwError && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 px-3 py-2 rounded-lg">
              {pwError}
            </p>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <button onClick={handleClosePasswordReset} disabled={pwSaving}
              className="flex-1 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-700 text-sm disabled:opacity-40">
              Cancel
            </button>
            <button onClick={handlePasswordReset} disabled={pwSaving}
              className="flex-1 py-2.5 rounded-xl bg-red-500/80 hover:bg-red-500 text-white font-semibold text-sm disabled:opacity-50 transition-colors">
              {pwSaving ? 'Resetting…' : 'Reset Password'}
            </button>
          </div>
        </div>
      </div>
    )}
  </>);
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
