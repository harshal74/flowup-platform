import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../services/api';
import { useAuth } from '../context/AuthContext';

interface Summary { total: number; active: number; suspended: number; addedThisMonth: number; }
interface FinanceSummary { totalRevenue: number; totalInvestment: number; totalExpenses: number; netProfit: number; }
interface AuditEntry { _id: string; action: string; restaurantId: string; restaurantName: string; performedByEmail: string; reason: string; createdAt: string; }

export default function DashboardPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [summary,  setSummary]  = useState<Summary | null>(null);
  const [finance,  setFinance]  = useState<FinanceSummary | null>(null);
  const [recentLogs, setRecentLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [sumRes, logRes, finRes] = await Promise.all([
          API.get('/platform/summary'),
          API.get('/platform/audit-logs?limit=10'),
          API.get('/platform/finance/summary'),
        ]);
        setSummary(sumRes.data.data);
        setRecentLogs(logRes.data.data || []);
        setFinance(finRes.data.data);
      } catch (err: any) {
        if (err?.response?.status === 401 || err?.response?.status === 403) { logout(); navigate('/login', { replace: true }); }
      } finally { setLoading(false); }
    })();
  }, [logout, navigate]);

  const cards = summary ? [
    { label: 'Total Restaurants', value: summary.total,          color: 'text-white'       },
    { label: 'Active',            value: summary.active,         color: 'text-green-400'   },
    { label: 'Suspended',         value: summary.suspended,      color: 'text-red-400'     },
    { label: 'Added This Month',  value: summary.addedThisMonth, color: 'text-orange-400'  },
  ] : [];

  const financeCards = finance ? [
    { label: 'Total Revenue',    value: finance.totalRevenue,    color: 'text-green-400',  prefix: '₹' },
    { label: 'Total Investment',  value: finance.totalInvestment, color: 'text-blue-400',   prefix: '₹' },
    { label: 'Total Expenses',   value: finance.totalExpenses,   color: 'text-red-400',    prefix: '₹' },
    { label: 'Net Profit',       value: finance.netProfit,       color: finance.netProfit >= 0 ? 'text-orange-400' : 'text-red-400', prefix: '₹' },
  ] : [];

  const actionLabel: Record<string, { text: string; color: string }> = {
    RESTAURANT_CREATED:             { text: 'Created',     color: 'text-green-400'  },
    RESTAURANT_SUSPENDED:           { text: 'Suspended',   color: 'text-red-400'    },
    RESTAURANT_REACTIVATED:         { text: 'Reactivated', color: 'text-blue-400'   },
    SUBSCRIPTION_AMOUNT_UPDATED:    { text: 'Subscription Updated', color: 'text-orange-400' },
    FINANCE_REVENUE_ADDED:          { text: 'Revenue Added',     color: 'text-green-400' },
    FINANCE_INVESTMENT_ADDED:       { text: 'Investment Added',  color: 'text-blue-400'  },
    FINANCE_EXPENSE_ADDED:          { text: 'Expense Added',     color: 'text-red-400'   },
    FINANCE_TRANSACTION_DELETED:    { text: 'Transaction Deleted', color: 'text-gray-400' },
  };

  if (loading) return <div className="space-y-4">{[1,2,3,4].map(i=><div key={i} className="h-24 rounded-xl bg-gray-800 animate-pulse"/>)}</div>;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-white">Platform Dashboard</h1>

      {/* Restaurant Summary Cards */}
      <div>
        <h2 className="text-xs text-gray-500 uppercase tracking-wide mb-3">Restaurants</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map(c => (
            <div key={c.label} className="p-5 rounded-xl bg-gray-800 border border-gray-700">
              <p className="text-xs text-gray-400 uppercase tracking-wide">{c.label}</p>
              <p className={`text-3xl font-bold mt-1 ${c.color}`}>{c.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Finance Summary Cards */}
      {financeCards.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs text-gray-500 uppercase tracking-wide">Platform Finances (All Time)</h2>
            <button onClick={() => navigate('/money-management')} className="text-xs text-orange-400 hover:text-orange-300">View Details →</button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {financeCards.map(c => (
              <div key={c.label} className="p-5 rounded-xl bg-gray-800 border border-gray-700">
                <p className="text-xs text-gray-400 uppercase tracking-wide">{c.label}</p>
                <p className={`text-2xl font-bold mt-1 ${c.color}`}>
                  {c.prefix}{Math.abs(c.value).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                </p>
                {c.label === 'Net Profit' && c.value < 0 && (
                  <p className="text-[10px] text-red-400/70 mt-0.5">Net loss</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-white">Recent Activity</h2>
          <button onClick={() => navigate('/audit-logs')} className="text-xs text-orange-400 hover:text-orange-300">View All →</button>
        </div>
        {recentLogs.length === 0 ? (
          <p className="text-gray-500 text-sm">No platform activity yet.</p>
        ) : (
          <div className="space-y-2">
            {recentLogs.map(log => (
              <div key={log._id} className="flex items-center justify-between p-3 rounded-lg bg-gray-800/50 border border-gray-700/50">
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-semibold ${actionLabel[log.action]?.color || 'text-gray-400'}`}>
                    {actionLabel[log.action]?.text || log.action}
                  </span>
                  <span className="text-sm text-white">{log.restaurantName || log.restaurantId}</span>
                  {log.reason && <span className="text-xs text-gray-500">— {log.reason}</span>}
                </div>
                <span className="text-xs text-gray-500">{new Date(log.createdAt).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
