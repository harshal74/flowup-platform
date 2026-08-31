import { useState, type FormEvent } from 'react';
import API from '../services/api';
import toast from 'react-hot-toast';

interface CreatedResult {
  restaurantId: string;
  restaurantName: string;
  adminName: string;
  adminEmail: string;
}

interface Props {
  onClose: () => void;
  onCreated: (result: CreatedResult) => void;
}

export default function CreateRestaurantModal({ onClose, onCreated }: Props) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    restaurantName: '',
    restaurantDescription: '',
    restaurantSlug: '',
    whatsappNumber: '',
    contactNumber: '',
    email: '',
    address: '',
    adminName: '',
    adminEmail: '',
    adminMobile: '',
    adminPassword: '',
    subscriptionAmount: '',
  });

  const set = (field: string, value: string) => setForm(f => ({ ...f, [field]: value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await API.post('/platform/restaurants', {
        ...form,
        subscriptionAmount: form.subscriptionAmount !== '' ? Number(form.subscriptionAmount) : 0,
      });
      const { restaurant, admin } = res.data;
      toast.success('Restaurant created successfully!');
      onCreated({
        restaurantId: restaurant.restaurantId,
        restaurantName: restaurant.restaurantName,
        adminName: admin.name,
        adminEmail: admin.email,
      });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to create restaurant');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-gray-900 rounded-2xl p-6 border border-gray-700">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-white">Create Restaurant</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide">Restaurant Details</h3>
          <input type="text" placeholder="Restaurant Name *" required value={form.restaurantName}
            onChange={e => set('restaurantName', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-orange-500 focus:outline-none" />
          <input type="text" placeholder="Description" value={form.restaurantDescription}
            onChange={e => set('restaurantDescription', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-orange-500 focus:outline-none" />
          <div>
            <input type="text" placeholder="Public URL Slug (optional, e.g. abc-cafe)" value={form.restaurantSlug}
              onChange={e => set('restaurantSlug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
              className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-orange-500 focus:outline-none" />
            <p className="text-xs text-gray-500 mt-1">Leave empty to auto-generate from name. Only lowercase letters, numbers, and hyphens.</p>
          </div>
          <input type="text" placeholder="WhatsApp Number *" required value={form.whatsappNumber}
            onChange={e => set('whatsappNumber', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-orange-500 focus:outline-none" />
          <input type="text" placeholder="Contact Number" value={form.contactNumber}
            onChange={e => set('contactNumber', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-orange-500 focus:outline-none" />
          <input type="email" placeholder="Restaurant Email" value={form.email}
            onChange={e => set('email', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-orange-500 focus:outline-none" />
          <input type="text" placeholder="Address" value={form.address}
            onChange={e => set('address', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-orange-500 focus:outline-none" />

          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide pt-2">Platform Billing (Private)</h3>
          <div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-semibold pointer-events-none">₹</span>
              <input
                type="number"
                min={0}
                step={0.01}
                placeholder="Subscription Amount (e.g. 999)"
                value={form.subscriptionAmount}
                onChange={e => set('subscriptionAmount', e.target.value)}
                className="w-full pl-8 pr-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-orange-500 focus:outline-none"
              />
            </div>
            <p className="text-xs text-gray-600 mt-1">
              Private platform billing amount — visible only to Platform Admin. Defaults to ₹0 if left empty.
            </p>
          </div>

          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wide pt-2">Admin Account</h3>
          <input type="text" placeholder="Admin Name *" required value={form.adminName}
            onChange={e => set('adminName', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-orange-500 focus:outline-none" />
          <input type="email" placeholder="Admin Email *" required value={form.adminEmail}
            onChange={e => set('adminEmail', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-orange-500 focus:outline-none" />
          <input type="text" placeholder="Admin Mobile *" required value={form.adminMobile}
            onChange={e => set('adminMobile', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-orange-500 focus:outline-none" />
          <input type="password" placeholder="Admin Password * (min 6 chars)" required minLength={6} value={form.adminPassword}
            onChange={e => set('adminPassword', e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:border-orange-500 focus:outline-none" />

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-xl bg-gray-800 border border-gray-700 text-gray-300 hover:bg-gray-700">
              Cancel
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold disabled:opacity-50">
              {loading ? 'Creating…' : 'Create Restaurant'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
