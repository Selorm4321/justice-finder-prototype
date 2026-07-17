import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { GlobalHeader } from './GlobalHeader';
import { useAppContext } from '../store/AppContext';
import { Home, Search, Folder, MessageSquare, CreditCard, Calendar, Users, Briefcase } from 'lucide-react';

export const Layout: React.FC = () => {
  const { state } = useAppContext();

  const clientLinks = [
    { to: '/', icon: <Home size={20} />, label: 'Dashboard' },
    { to: '/calendar', icon: <Calendar size={20} />, label: 'Calendar' },
    { to: '/cases', icon: <Folder size={20} />, label: 'My Cases & Vault' },
    { to: '/search', icon: <Search size={20} />, label: 'Find a Lawyer' },
    { to: '/billing', icon: <CreditCard size={20} />, label: 'Billing' },
  ];

  const attorneyLinks = [
    { to: '/', icon: <Home size={20} />, label: 'Dashboard' },
    { to: '/calendar', icon: <Calendar size={20} />, label: 'Schedule' },
    { to: '/crm', icon: <Users size={20} />, label: 'Clients & Cases' },
    { to: '/vault', icon: <Briefcase size={20} />, label: 'Legal Vault' },
    { to: '/earnings', icon: <CreditCard size={20} />, label: 'Earnings' },
  ];

  const navLinks = state.activeRole === 'client' ? clientLinks : attorneyLinks;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      <GlobalHeader />
      
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-slate-200 flex-shrink-0 flex flex-col">
          <nav className="flex-1 px-4 py-6 space-y-2">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) => 
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-colors ${
                    isActive 
                      ? 'bg-slate-100 text-emerald-700' 
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                {link.icon}
                {link.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
