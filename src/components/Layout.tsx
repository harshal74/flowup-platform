import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { newLeadCount, supportNewCount, isConnected } = useNotification();

  const handleLogout = () => { logout(); navigate('/login', { replace: true }); };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `shrink-0 whitespace-nowrap px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive ? 'bg-orange-500/20 text-orange-400' : 'text-gray-400 hover:text-white hover:bg-gray-800'
    }`;

  return (
    <div className="min-h-screen bg-gray-950">
      <header className="border-b border-gray-800 sticky top-0 z-30 bg-gray-950/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-6 min-w-0">
            {/* Logo */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-8 h-8 bg-orange-500 rounded-xl flex items-center justify-center">
                <span className="text-sm font-black text-white">F</span>
              </div>
              <span className="text-white font-bold hidden sm:inline">FlowUp Platform</span>
            </div>

            {/* Nav — scrolls horizontally on narrow screens instead of widening the page */}
            <nav className="flex items-center gap-1 min-w-0 overflow-x-auto">
              <NavLink to="/dashboard"   className={linkClass}>Dashboard</NavLink>
              <NavLink to="/restaurants" className={linkClass}>Restaurants</NavLink>

              {/* Enquiries with NEW-lead badge */}
              <NavLink to="/enquiries" className={({ isActive }) =>
                `relative shrink-0 whitespace-nowrap px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                  isActive ? 'bg-orange-500/20 text-orange-400' : 'text-gray-400 hover:text-white hover:bg-gray-800'
                }`}>
                Enquiries
                {newLeadCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1
                                   rounded-full bg-orange-500 text-white text-[10px] font-bold">
                    {newLeadCount > 99 ? '99+' : newLeadCount}
                  </span>
                )}
              </NavLink>

              <NavLink to="/audit-logs"        className={linkClass}>Audit Logs</NavLink>
              <NavLink to="/login-activity"   className={linkClass}>Login Activity</NavLink>
              <NavLink to="/money-management" className={linkClass}>Money</NavLink>
              {/* Support with NEW-query badge */}
              <NavLink to="/support-queries" className={({ isActive }) =>
                `relative shrink-0 whitespace-nowrap px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                  isActive ? 'bg-orange-500/20 text-orange-400' : 'text-gray-400 hover:text-white hover:bg-gray-800'
                }`}>
                Support
                {supportNewCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1
                                   rounded-full bg-orange-500 text-white text-[10px] font-bold">
                    {supportNewCount > 99 ? '99+' : supportNewCount}
                  </span>
                )}
              </NavLink>
              <NavLink to="/support-settings" className={linkClass}>Support Settings</NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0 ml-3">
            {/* Socket connection dot */}
            <span
              title={isConnected ? 'Live notifications on' : 'Connecting…'}
              className={`w-2 h-2 rounded-full hidden sm:inline-block ${isConnected ? 'bg-green-500' : 'bg-gray-600'}`}
            />
            <span className="text-xs text-gray-500 hidden sm:inline">{user?.email}</span>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-300 hover:text-white text-xs font-medium transition-colors"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <Outlet />
      </main>
    </div>
  );
}
