import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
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
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [newLeads,    setNewLeads]    = useState<LeadNotif[]>([]);
  const [isConnected, setIsConnected] = useState(false);

  const newLeadCount = newLeads.length;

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
    connectSocket();

    const onConnect    = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);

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

    socket.on('connect',      onConnect);
    socket.on('disconnect',   onDisconnect);
    socket.on('new_lead',     onNewLead);
    socket.on('lead_updated', onLeadUpdated);

    setIsConnected(socket.connected);

    return () => {
      socket.off('connect',      onConnect);
      socket.off('disconnect',   onDisconnect);
      socket.off('new_lead',     onNewLead);
      socket.off('lead_updated', onLeadUpdated);
      disconnectSocket();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <NotificationContext.Provider value={{ newLeads, newLeadCount, isConnected, refreshNewLeads }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotification must be used within NotificationProvider');
  return ctx;
}
