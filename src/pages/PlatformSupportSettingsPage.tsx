import { useState, useEffect } from 'react';
import API from '../services/api';
import toast from 'react-hot-toast';

interface SupportSettings {
  supportEmail:        string;
  supportPhone:        string;
  announcementText:    string;
  announcementEnabled: boolean;
}

export default function PlatformSupportSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState(false);

  const [supportEmail,        setSupportEmail]        = useState('');
  const [supportPhone,        setSupportPhone]        = useState('');
  const [announcementText,    setAnnouncementText]    = useState('');
  const [announcementEnabled, setAnnouncementEnabled] = useState(false);

  // ── Load current settings ─────────────────────────────────────
  useEffect(() => {
    API.get('/platform/support/settings')
      .then(res => {
        const d: SupportSettings = res.data.data;
        setSupportEmail(d.supportEmail        || '');
        setSupportPhone(d.supportPhone        || '');
        setAnnouncementText(d.announcementText || '');
        setAnnouncementEnabled(d.announcementEnabled ?? false);
      })
      .catch(() => toast.error('Failed to load support settings.'))
      .finally(() => setLoading(false));
  }, []);

  // ── Save ──────────────────────────────────────────────────────
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await API.put('/platform/support/settings', {
        supportEmail:        supportEmail.trim(),
        supportPhone:        supportPhone.trim(),
        announcementText:    announcementText.trim(),
        announcementEnabled,
      });
      toast.success('Support settings saved.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-48 bg-gray-800 rounded-xl" />
        <div className="h-40 w-full bg-gray-800 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Support Settings</h1>
        <p className="text-sm text-gray-400 mt-1">
          Configure the contact info and announcement displayed on the restaurant admin's Contact &amp; Support page.
          Changes take effect immediately — no redeployment needed.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-5">

        {/* Support email */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">
            Support Email
          </label>
          <input
            type="email"
            value={supportEmail}
            onChange={e => setSupportEmail(e.target.value)}
            placeholder="support@flowup.co.in"
            maxLength={200}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
          <p className="text-xs text-gray-500 mt-1">
            Displayed as a clickable mailto link on the support page.
          </p>
        </div>

        {/* Support phone */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">
            Support Phone
          </label>
          <input
            type="tel"
            value={supportPhone}
            onChange={e => setSupportPhone(e.target.value)}
            placeholder="+91 XXXXX XXXXX"
            maxLength={40}
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
          <p className="text-xs text-gray-500 mt-1">
            Displayed as a clickable tel link on the support page.
          </p>
        </div>

        {/* Divider */}
        <hr className="border-gray-800" />

        {/* Announcement toggle */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-gray-300">Show Announcement</p>
            <p className="text-xs text-gray-500 mt-0.5">
              Display the announcement banner on the support page.
              Disabling hides the banner but preserves the message text.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAnnouncementEnabled(v => !v)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0 ${
              announcementEnabled ? 'bg-orange-500' : 'bg-gray-700'
            }`}
          >
            <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
              announcementEnabled ? 'translate-x-6' : 'translate-x-1'
            }`} />
          </button>
        </div>

        {/* Announcement text */}
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-1.5">
            Announcement Text
          </label>
          <textarea
            value={announcementText}
            onChange={e => setAnnouncementText(e.target.value)}
            rows={4}
            maxLength={1000}
            placeholder="e.g. We are experiencing higher than normal query volumes. Response times may be delayed."
            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 resize-y"
          />
          <div className="flex justify-between mt-1">
            <p className="text-xs text-gray-500">
              {announcementEnabled
                ? 'Banner is currently visible to all restaurant admins.'
                : 'Banner is currently hidden.'}
            </p>
            <p className="text-xs text-gray-500">{announcementText.length}/1000</p>
          </div>
        </div>

        {/* Save button */}
        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-semibold text-sm transition-colors disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
}
