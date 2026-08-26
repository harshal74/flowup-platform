import { useState, useEffect, useCallback, useRef } from 'react';
import API from '../services/api';
import toast from 'react-hot-toast';

// ── Types ─────────────────────────────────────────────────────────
interface Lead {
  _id: string;
  name: string;
  restaurantName: string;
  phone: string;
  email: string;
  city?: string;
  message?: string;
  status: LeadStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  contactedAt?: string;
  demoScheduledAt?: string;
  demoCompletedAt?: string;
  convertedAt?: string;
  closedAt?: string;
  convertedRestaurantId?: string;
  convertedBy?: { name: string; email: string };
}

type LeadStatus =
  | 'NEW' | 'CONTACTED' | 'DEMO_SCHEDULED' | 'DEMO_COMPLETED'
  | 'PAYMENT_PENDING' | 'CONVERTED' | 'NOT_INTERESTED' | 'CLOSED';

interface Summary {
  total: number; NEW: number; CONTACTED: number; DEMO_SCHEDULED: number;
  DEMO_COMPLETED: number; PAYMENT_PENDING: number; CONVERTED: number;
  NOT_INTERESTED: number; CLOSED: number; active: number;
}

// ── Status config ──────────────────────────────────────────────────
const STATUS_CFG: Record<LeadStatus, { label: string; bg: string; text: string; dot: string }> = {
  NEW:             { label: 'New',             bg: 'bg-amber-500/20',   text: 'text-amber-400',  dot: 'bg-amber-400'  },
  CONTACTED:       { label: 'Contacted',       bg: 'bg-blue-500/20',    text: 'text-blue-400',   dot: 'bg-blue-400'   },
  DEMO_SCHEDULED:  { label: 'Demo Scheduled',  bg: 'bg-purple-500/20',  text: 'text-purple-400', dot: 'bg-purple-400' },
  DEMO_COMPLETED:  { label: 'Demo Completed',  bg: 'bg-cyan-500/20',    text: 'text-cyan-400',   dot: 'bg-cyan-400'   },
  PAYMENT_PENDING: { label: 'Payment Pending', bg: 'bg-orange-500/20',  text: 'text-orange-400', dot: 'bg-orange-400' },
  CONVERTED:       { label: 'Converted',       bg: 'bg-green-500/20',   text: 'text-green-400',  dot: 'bg-green-400'  },
  NOT_INTERESTED:  { label: 'Not Interested',  bg: 'bg-gray-500/20',    text: 'text-gray-400',   dot: 'bg-gray-500'   },
  CLOSED:          { label: 'Closed',          bg: 'bg-gray-700/40',    text: 'text-gray-500',   dot: 'bg-gray-600'   },
};

const ALL_STATUSES = Object.keys(STATUS_CFG) as LeadStatus[];

function StatusBadge({ status }: { status: LeadStatus }) {
  const c = STATUS_CFG[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold ${c.bg} ${c.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
      {c.label}
    </span>
  );
}

function fmt(d?: string) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function toWaNum(phone: string) {
  const d = phone.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) return d;
  const ten = d.replace(/^0/, '').slice(-10);
  return ten.length === 10 ? `91${ten}` : d;
}

// ─────────────────────────────────────────────────────────────────
export default function EnquiriesPage() {
  const [leads,        setLeads]        = useState<Lead[]>([]);
  const [summary,      setSummary]      = useState<Partial<Summary>>({});
  const [loading,      setLoading]      = useState(true);
  const [search,       setSearch]       = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortOrder,    setSortOrder]    = useState<'desc' | 'asc'>('desc');
  const [selected,     setSelected]     = useState<Lead | null>(null);

  // Detail drawer state
  const [noteInput,    setNoteInput]    = useState('');
  const [saving,       setSaving]       = useState(false);
  const [deleting,     setDeleting]     = useState(false);
  const [confirmDel,   setConfirmDel]   = useState(false);

  // Convert modal state
  const [showConvert,  setShowConvert]  = useState(false);
  const [converting,   setConverting]   = useState(false);
  const [convertForm,  setConvertForm]  = useState({
    adminName: '', adminEmail: '', adminMobile: '', adminPassword: '',
    whatsappNumber: '', contactNumber: '', address: '',
  });
  const [convertResult, setConvertResult] = useState<{ restaurantId: string; restaurantName: string; slug?: string } | null>(null);

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Fetch ──────────────────────────────────────────────────────
  const fetchLeads = useCallback(async (overrideSearch?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      const q = overrideSearch !== undefined ? overrideSearch : search;
      if (statusFilter) params.set('status', statusFilter);
      if (q.trim()) params.set('search', q.trim());
      params.set('sortOrder', sortOrder);
      const res = await API.get(`/leads?${params}`);
      setLeads(res.data.data || []);
      setSummary(res.data.summary || {});
    } catch { toast.error('Failed to load enquiries'); }
    finally { setLoading(false); }
  }, [statusFilter, sortOrder, search]);

  useEffect(() => { fetchLeads(); }, [fetchLeads]);

  const handleSearchChange = (val: string) => {
    setSearch(val);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => fetchLeads(val), 380);
  };

  // ── Open detail ────────────────────────────────────────────────
  const openDetail = (lead: Lead) => {
    setSelected(lead);
    setNoteInput(lead.notes || '');
    setConfirmDel(false);
    setShowConvert(false);
    setConvertResult(null);
    setConvertForm({ adminName: lead.name, adminEmail: lead.email, adminMobile: lead.phone,
      adminPassword: '', whatsappNumber: lead.phone, contactNumber: '', address: '' });
  };

  // ── Status update ──────────────────────────────────────────────
  const handleStatusUpdate = async (id: string, status: LeadStatus) => {
    setSaving(true);
    try {
      const res = await API.patch(`/leads/${id}`, { status });
      const updated = res.data.data as Lead;
      setLeads(prev => prev.map(l => l._id === id ? updated : l));
      if (selected?._id === id) setSelected(updated);
      toast.success(`Status → ${STATUS_CFG[status].label}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Update failed');
    } finally { setSaving(false); }
  };

  // ── Note save ──────────────────────────────────────────────────
  const handleNoteSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await API.patch(`/leads/${selected._id}`, { notes: noteInput });
      const updated = res.data.data as Lead;
      setLeads(prev => prev.map(l => l._id === selected._id ? updated : l));
      setSelected(updated);
      toast.success('Note saved');
    } catch { toast.error('Save failed'); }
    finally { setSaving(false); }
  };

  // ── Delete ─────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!selected) return;
    setDeleting(true);
    try {
      await API.delete(`/leads/${selected._id}`);
      setLeads(prev => prev.filter(l => l._id !== selected._id));
      setSelected(null);
      toast.success('Enquiry deleted');
    } catch { toast.error('Delete failed'); }
    finally { setDeleting(false); }
  };

  // ── Convert ────────────────────────────────────────────────────
  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setConverting(true);
    try {
      const res = await API.post(`/leads/${selected._id}/convert`, convertForm);
      const { restaurant, lead: updatedLead } = res.data;
      setConvertResult(restaurant);
      const updated = { ...selected, ...updatedLead } as Lead;
      setLeads(prev => prev.map(l => l._id === selected._id ? updated : l));
      setSelected(updated);
      setShowConvert(false);
      toast.success('Restaurant created and lead converted!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Conversion failed');
    } finally { setConverting(false); }
  };

  // ── Summary tiles ──────────────────────────────────────────────
  const tiles = [
    { key: '',               label: 'Total',           value: summary.total          || 0, color: 'text-white'         },
    { key: 'NEW',            label: 'New',             value: summary.NEW            || 0, color: 'text-amber-400'     },
    { key: 'CONTACTED',      label: 'Contacted',       value: summary.CONTACTED      || 0, color: 'text-blue-400'      },
    { key: 'DEMO_SCHEDULED', label: 'Demo Scheduled',  value: summary.DEMO_SCHEDULED || 0, color: 'text-purple-400'    },
    { key: 'PAYMENT_PENDING',label: 'Payment Pending', value: summary.PAYMENT_PENDING|| 0, color: 'text-orange-400'    },
    { key: 'CONVERTED',      label: 'Converted',       value: summary.CONVERTED      || 0, color: 'text-green-400'     },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Business Enquiries</h1>
          <p className="text-sm text-gray-400 mt-0.5">FlowUp sales leads from the landing page</p>
        </div>
        <button onClick={() => fetchLeads()} className="px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 hover:text-white text-xs">
          ↻ Refresh
        </button>
      </div>

      {/* Summary Tiles */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
        {tiles.map(t => (
          <button key={t.key}
            onClick={() => setStatusFilter(f => f === t.key ? '' : t.key)}
            className={`p-3 rounded-xl bg-gray-800 border text-left transition-all hover:border-orange-500/40
              ${statusFilter === t.key ? 'border-orange-500' : 'border-gray-700'}`}
          >
            <p className="text-[10px] text-gray-500 uppercase tracking-wide">{t.label}</p>
            <p className={`text-xl font-bold mt-0.5 ${t.color}`}>{t.value}</p>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text" value={search}
          onChange={e => handleSearchChange(e.target.value)}
          placeholder="Search restaurant, name, phone, email, city…"
          className="flex-1 px-4 py-2 rounded-xl bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-orange-500"
        />
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 text-sm focus:outline-none focus:border-orange-500">
          <option value="">All Status</option>
          {ALL_STATUSES.map(s => <option key={s} value={s}>{STATUS_CFG[s].label}</option>)}
        </select>
        <select value={sortOrder} onChange={e => setSortOrder(e.target.value as 'asc'|'desc')}
          className="px-3 py-2 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 text-sm focus:outline-none focus:border-orange-500">
          <option value="desc">Newest First</option>
          <option value="asc">Oldest First</option>
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">{[1,2,3].map(i=><div key={i} className="h-14 rounded-xl bg-gray-800 animate-pulse"/>)}</div>
      ) : leads.length === 0 ? (
        <div className="text-center py-16 bg-gray-800/40 rounded-2xl border border-gray-700">
          <p className="text-2xl mb-2">📋</p>
          <p className="text-white font-semibold">No enquiries yet</p>
          <p className="text-gray-400 text-sm mt-1">New FlowUp business enquiries from the landing page will appear here.</p>
        </div>
      ) : (
        <>
          {/* Desktop */}
          <div className="hidden md:block overflow-hidden rounded-xl border border-gray-700">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-800/80 border-b border-gray-700">
                  {['Restaurant','Contact Person','Phone','Email','City','Status','Submitted','Actions'].map(h=>(
                    <th key={h} className="text-left px-4 py-3 text-xs text-gray-400 font-semibold uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {leads.map(l=>(
                  <tr key={l._id} className="hover:bg-gray-800/40 transition-colors">
                    <td className="px-4 py-3 font-medium text-white">{l.restaurantName}</td>
                    <td className="px-4 py-3 text-gray-300">{l.name}</td>
                    <td className="px-4 py-3 text-gray-400 font-mono text-xs">{l.phone}</td>
                    <td className="px-4 py-3 text-gray-400 max-w-[160px] truncate">{l.email}</td>
                    <td className="px-4 py-3 text-gray-400">{l.city || '—'}</td>
                    <td className="px-4 py-3"><StatusBadge status={l.status}/></td>
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">{fmt(l.createdAt)}</td>
                    <td className="px-4 py-3">
                      <button onClick={()=>openDetail(l)}
                        className="px-3 py-1 rounded-lg bg-gray-700 text-gray-300 hover:text-white text-xs transition-colors">
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {leads.map(l=>(
              <div key={l._id} className="p-4 rounded-xl bg-gray-800 border border-gray-700 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-white">{l.restaurantName}</p>
                    <p className="text-xs text-gray-400">{l.name} · {l.phone}</p>
                  </div>
                  <StatusBadge status={l.status}/>
                </div>
                {l.city && <p className="text-xs text-gray-500">{l.city}</p>}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500">{fmt(l.createdAt)}</span>
                  <button onClick={()=>openDetail(l)}
                    className="px-3 py-1 rounded-lg bg-gray-700 text-gray-300 text-xs">View →</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ── Detail Drawer ─────────────────────────────────────────── */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={()=>setSelected(null)}/>

          {/* Panel */}
          <div className="relative w-full max-w-lg bg-gray-900 border-l border-gray-700 flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700 shrink-0">
              <div>
                <p className="font-bold text-white text-base">{selected.restaurantName}</p>
                <StatusBadge status={selected.status}/>
              </div>
              <button onClick={()=>setSelected(null)} className="text-gray-400 hover:text-white text-xl leading-none">×</button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

              {/* Contact info */}
              <section className="space-y-2">
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Contact Information</h3>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Name',    value: selected.name },
                    { label: 'City',    value: selected.city || '—' },
                    { label: 'Phone',   value: selected.phone },
                    { label: 'Email',   value: selected.email },
                    { label: 'Submitted', value: fmt(selected.createdAt) },
                    { label: 'Updated',   value: fmt(selected.updatedAt) },
                  ].map(f=>(
                    <div key={f.label}>
                      <p className="text-[10px] text-gray-500 uppercase">{f.label}</p>
                      <p className="text-sm text-white break-all">{f.value}</p>
                    </div>
                  ))}
                </div>
                {selected.message && (
                  <div className="mt-2 p-3 rounded-xl bg-gray-800 border border-gray-700 text-sm text-gray-300 italic">
                    "{selected.message}"
                  </div>
                )}
              </section>

              {/* Contact actions */}
              <section className="space-y-2">
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Contact</h3>
                <div className="flex gap-2 flex-wrap">
                  <a href={`tel:${selected.phone}`}
                    className="flex-1 min-w-[80px] flex items-center justify-center gap-2 py-2 rounded-xl bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm font-medium transition-colors">
                    📞 Call
                  </a>
                  <a href={`https://wa.me/${toWaNum(selected.phone)}`} target="_blank" rel="noopener noreferrer"
                    className="flex-1 min-w-[80px] flex items-center justify-center gap-2 py-2 rounded-xl bg-green-900/40 hover:bg-green-900/60 text-green-400 text-sm font-medium transition-colors">
                    💬 WhatsApp
                  </a>
                  <a href={`mailto:${selected.email}`}
                    className="flex-1 min-w-[80px] flex items-center justify-center gap-2 py-2 rounded-xl bg-blue-900/30 hover:bg-blue-900/50 text-blue-400 text-sm font-medium transition-colors">
                    ✉️ Email
                  </a>
                </div>
              </section>

              {/* Status update */}
              {selected.status !== 'CONVERTED' && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Update Status</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {ALL_STATUSES.filter(s => s !== 'CONVERTED').map(s=>(
                      <button key={s} disabled={saving || selected.status === s}
                        onClick={() => handleStatusUpdate(selected._id, s)}
                        className={`py-2 rounded-xl text-xs font-semibold transition-all disabled:opacity-50
                          ${selected.status === s
                            ? `${STATUS_CFG[s].bg} ${STATUS_CFG[s].text}`
                            : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'}`}>
                        {STATUS_CFG[s].label}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Conversion info (if already converted) */}
              {selected.status === 'CONVERTED' && selected.convertedRestaurantId && (
                <section className="p-4 rounded-xl bg-green-900/20 border border-green-700/40 space-y-1">
                  <p className="text-xs font-semibold text-green-400 uppercase">Converted</p>
                  <p className="text-sm text-white">Restaurant ID: <span className="font-mono text-orange-400">{selected.convertedRestaurantId}</span></p>
                  {selected.convertedAt && <p className="text-xs text-gray-400">Converted on {fmt(selected.convertedAt)}</p>}
                  {selected.convertedBy && <p className="text-xs text-gray-400">By {selected.convertedBy.name}</p>}
                </section>
              )}

              {/* Convert result after just converting */}
              {convertResult && (
                <section className="p-4 rounded-xl bg-green-900/20 border border-green-700/40 space-y-2">
                  <p className="text-sm font-bold text-green-400">✓ Restaurant Created Successfully</p>
                  <p className="text-sm text-white">{convertResult.restaurantName}</p>
                  <p className="text-xs text-gray-400 font-mono">ID: {convertResult.restaurantId}</p>
                  {convertResult.slug && <p className="text-xs text-orange-400 font-mono">/{convertResult.slug}</p>}
                </section>
              )}

              {/* Internal notes */}
              <section className="space-y-2">
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Internal Notes</h3>
                <textarea rows={4} value={noteInput} onChange={e=>setNoteInput(e.target.value)}
                  placeholder="Add private notes about this lead…"
                  className="w-full px-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-500 resize-none focus:outline-none focus:border-orange-500"/>
                <button disabled={saving} onClick={handleNoteSave}
                  className="w-full py-2 rounded-xl bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm disabled:opacity-50 transition-colors">
                  {saving ? 'Saving…' : 'Save Note'}
                </button>
              </section>

              {/* Create Restaurant */}
              {selected.status !== 'CONVERTED' && !showConvert && (
                <section>
                  <button onClick={()=>setShowConvert(true)}
                    className="w-full py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm transition-colors">
                    🏪 Create Restaurant
                  </button>
                  <p className="text-xs text-gray-500 mt-1 text-center">Convert this lead into a FlowUp restaurant</p>
                </section>
              )}

              {/* Convert form */}
              {showConvert && selected.status !== 'CONVERTED' && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">Create Restaurant from Lead</h3>
                    <button onClick={()=>setShowConvert(false)} className="text-gray-400 text-xs hover:text-white">Cancel</button>
                  </div>
                  <div className="p-3 rounded-xl bg-gray-800 border border-gray-700 text-xs text-gray-400">
                    Restaurant name "<span className="text-white">{selected.restaurantName}</span>" and email "<span className="text-white">{selected.email}</span>" will be pre-filled. Please provide the remaining required fields.
                  </div>
                  <form onSubmit={handleConvert} className="space-y-2">
                    {[
                      { key: 'adminName',     label: 'Admin Name *',         type: 'text',     required: true,  placeholder: 'e.g. Rahul Patil' },
                      { key: 'adminEmail',    label: 'Admin Email *',        type: 'email',    required: true,  placeholder: 'admin login email' },
                      { key: 'adminMobile',   label: 'Admin Mobile *',       type: 'tel',      required: true,  placeholder: '+91 XXXXX XXXXX' },
                      { key: 'adminPassword', label: 'Admin Password * (min 6)', type: 'password', required: true, placeholder: 'Set initial password' },
                      { key: 'whatsappNumber',label: 'WhatsApp Number *',    type: 'tel',      required: true,  placeholder: '+91 XXXXX XXXXX' },
                      { key: 'contactNumber', label: 'Contact Number',       type: 'tel',      required: false, placeholder: 'Optional' },
                      { key: 'address',       label: 'Address',              type: 'text',     required: false, placeholder: 'Restaurant address' },
                    ].map(f=>(
                      <div key={f.key}>
                        <label className="block text-xs text-gray-400 mb-1">{f.label}</label>
                        <input type={f.type} required={f.required} placeholder={f.placeholder}
                          value={(convertForm as any)[f.key]}
                          onChange={e=>setConvertForm(prev=>({...prev, [f.key]: e.target.value}))}
                          className="w-full px-3 py-2 rounded-xl bg-gray-800 border border-gray-700 text-white text-sm placeholder-gray-500 focus:outline-none focus:border-orange-500"/>
                      </div>
                    ))}
                    <div className="flex gap-2 pt-2">
                      <button type="button" onClick={()=>setShowConvert(false)}
                        className="flex-1 py-2.5 rounded-xl bg-gray-700 text-gray-300 text-sm">Cancel</button>
                      <button type="submit" disabled={converting}
                        className="flex-1 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm disabled:opacity-50">
                        {converting ? 'Creating…' : 'Confirm & Create'}
                      </button>
                    </div>
                  </form>
                </section>
              )}

              {/* Delete */}
              <section className="pt-2 border-t border-gray-700/50">
                {confirmDel ? (
                  <div className="space-y-2">
                    <p className="text-sm text-red-400">Permanently delete this enquiry?</p>
                    <div className="flex gap-2">
                      <button disabled={deleting} onClick={handleDelete}
                        className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm disabled:opacity-50">
                        {deleting ? 'Deleting…' : 'Yes, Delete'}
                      </button>
                      <button onClick={()=>setConfirmDel(false)}
                        className="flex-1 py-2 rounded-xl bg-gray-700 text-gray-300 text-sm">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={()=>setConfirmDel(true)}
                    className="w-full py-2 rounded-xl bg-gray-800 border border-gray-700/50 text-red-400 hover:bg-red-900/20 text-sm transition-colors">
                    🗑 Delete Enquiry
                  </button>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
