import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import API from '../services/api';
import socket, { connectSocket, disconnectSocket } from '../services/socket';

export interface LeadNotif {
  _id: string;
  name: string;
  restaurantName: string;
  phone: string;
  email: string;
  city?: string;
  status: string;
  createdAt: string;
}

interface NotificationContextType {
  newLeads: LeadNotif[];
  newLeadCount: number;
  isConnected: boolean;
  refreshNewLeads: () => Promise<void>;
  /** Number of support queries with status NEW (drives the Support nav badge). */
  supportNewCount: number;
  /** Set the count from an already-fetched summary (no extra request). */
  setSupportNewCount: (n: number) => void;
  refreshSupportCount: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [newLeads,    setNewLeads]    = useState<LeadNotif[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [supportNewCount, setSupportNewCountState] = useState(0);

  const navigate    = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  // IDs of support queries already counted/announced — prevents double counting
  // when the same event is delivered twice (e.g. re-subscription or replay).
  const seenSupportIds = useRef<Set<string>>(new Set());

  const newLeadCount = newLeads.length;

  const setSupportNewCount = useCallback((n: number) => {
    setSupportNewCountState(Math.max(0, Number.isFinite(n) ? n : 0));
  }, []);

  // ── Load NEW support-query count (summary.NEW) ─────────────────
  const refreshSupportCount = useCallback(async () => {
    try {
      const res = await API.get('/platform/support/queries?limit=1');
      const n = Number(res.data?.summary?.NEW);
      if (Number.isFinite(n)) {
        setSupportNewCountState(Math.max(0, n));
      }
    } catch {
      // Non-fatal — badge keeps its previous value
    }
  }, []);

  // ── Load NEW leads from REST ───────────────────────────────────
  const refreshNewLeads = useCallback(async () => {
    try {
      const res = await API.get('/leads?status=NEW&limit=100');
      const items: LeadNotif[] = (res.data.data || []).map((l: any) => ({
        _id:            String(l._id),
        name:           l.name           || '',
        restaurantName: l.restaurantName || '',
        phone:          l.phone          || '',
        email:          l.email          || '',
        city:           l.city           || '',
        status:         l.status,
        createdAt:      l.createdAt,
      }));
      setNewLeads(items);
    } catch {
      // Non-fatal — badge just won't show live count on auth failure
    }
  }, []);

  // ── Socket setup ───────────────────────────────────────────────
  useEffect(() => {
    refreshNewLeads();
    refreshSupportCount();
    connectSocket();

    // The initial 'connect' is covered by the fetches above; every later
    // 'connect' is a reconnect, so resync counts that may have changed while
    // the socket was down.
    let firstConnect = true;
    const onConnect = () => {
      setIsConnected(true);
      if (firstConnect) { firstConnect = false; return; }
      refreshNewLeads();
      refreshSupportCount();
    };
    const onDisconnect = () => setIsConnected(false);

    // New support query submitted by a restaurant admin
    const onNewSupportQuery = (q: any) => {
      const id = q?._id ? String(q._id) : '';
      if (!id || seenSupportIds.current.has(id)) return;
      seenSupportIds.current.add(id);
      setSupportNewCountState(prev => prev + 1);

      const restaurant = q.restaurantName || 'A restaurant';
      const subject    = q.subject || 'New support query';
      toast(
        (t) => (
          <div
            role="button"
            tabIndex={0}
            style={{ cursor: 'pointer', maxWidth: 320 }}
            onClick={() => { toast.dismiss(t.id); navigateRef.current(`/support-queries?open=${encodeURIComponent(id)}`); }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { toast.dismiss(t.id); navigateRef.current(`/support-queries?open=${encodeURIComponent(id)}`); }
            }}
          >
            <div style={{ fontWeight: 600 }}>New support query</div>
            <div style={{ fontSize: 13, opacity: 0.85 }}>{restaurant}: {subject}</div>
          </div>
        ),
        { id: `support-query-${id}`, duration: 8000 }
      );
    };

    // New lead submitted from the landing page
    const onNewLead = (lead: any) => {
      const id = String(lead._id);
      const item: LeadNotif = {
        _id:            id,
        name:           lead.name           || '',
        restaurantName: lead.restaurantName || '',
        phone:          lead.phone          || '',
        email:          lead.email          || '',
        city:           lead.city           || '',
        status:         lead.status         || 'NEW',
        createdAt:      lead.createdAt      || new Date().toISOString(),
      };
      setNewLeads(prev => prev.some(l => l._id === id) ? prev : [item, ...prev]);
    };

    // Lead updated (status changed from the platform) — remove from NEW list if no longer NEW
    const onLeadUpdated = (payload: { _id: string; status: string }) => {
      if (payload.status !== 'NEW') {
        setNewLeads(prev => prev.filter(l => l._id !== payload._id));
      }
    };

    socket.on('connect',           onConnect);
    socket.on('disconnect',        onDisconnect);
    socket.on('new_lead',          onNewLead);
    socket.on('lead_updated',      onLeadUpdated);
    socket.on('new_support_query', onNewSupportQuery);

    setIsConnected(socket.connected);

    return () => {
      socket.off('connect',           onConnect);
      socket.off('disconnect',        onDisconnect);
      socket.off('new_lead',          onNewLead);
      socket.off('lead_updated',      onLeadUpdated);
      socket.off('new_support_query', onNewSupportQuery);
      disconnectSocket();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <NotificationContext.Provider value={{
      newLeads, newLeadCount, isConnected, refreshNewLeads,
      supportNewCount, setSupportNewCount, refreshSupportCount,
    }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotification must be used within NotificationProvider');
  return ctx;
}
