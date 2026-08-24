import { useState } from 'react';

interface Restaurant { restaurantId: string; restaurantName: string; }
interface Props { restaurant: Restaurant; onClose: () => void; onConfirm: (restaurantId: string, reason: string) => Promise<void>; }

export default function SuspendModal({ restaurant, onClose, onConfirm }: Props) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!reason.trim()) return;
    setLoading(true);
    await onConfirm(restaurant.restaurantId, reason.trim());
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-md bg-gray-900 rounded-2xl border border-gray-700 p-6" onClick={e => e.stopPropagation()}>
        <h2 className="text-lg font-bold text-white mb-1">Suspend Restaurant</h2>
        <p className="text-sm text-gray-400 mb-4">
          Suspending <strong className="text-white">{restaurant.restaurantName}</strong> will prevent its Admin, Staff, and Customers from accessing FlowUp.
        </p>

        <label className="block text-xs text-gray-500 uppercase tracking-wide mb-1">Reason *</label>
        <textarea
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder="Payment overdue, terms violation, customer request…"
          rows={3}
          maxLength={500}
          className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 text-sm focus:outline-none focus:border-orange-500 resize-none"
        />
        <p className="text-xs text-gray-600 mt-1 text-right">{reason.length}/500</p>

        <div className="flex gap-3 mt-4">
          <button onClick={onClose} disabled={loading} className="flex-1 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-700 text-sm font-medium">Cancel</button>
          <button onClick={handleSubmit} disabled={loading || !reason.trim()} className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-50 transition-colors">
            {loading ? 'Suspending…' : 'Suspend Restaurant'}
          </button>
        </div>
      </div>
    </div>
  );
}
