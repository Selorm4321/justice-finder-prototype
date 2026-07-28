import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useAppContext } from './store/AppContext';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { SearchMatch } from './pages/SearchMatch';
import { CasesVault } from './pages/CasesVault';
import { CalendarView } from './pages/CalendarView';

// Placeholder Pages
const CommunicationHub = () => <div className="p-6 bg-white rounded-lg shadow"><h2 className="text-2xl font-bold">Communication Hub</h2></div>;
const Billing = () => <div className="p-6 bg-white rounded-lg shadow"><h2 className="text-2xl font-bold">Payment & Billing Portal</h2></div>;

const CRM = () => <div className="p-6 bg-white rounded-lg shadow"><h2 className="text-2xl font-bold">Client & Case Manager (CRM)</h2></div>;
const LegalVault = () => <div className="p-6 bg-white rounded-lg shadow"><h2 className="text-2xl font-bold">Secure Legal Vault</h2></div>;
const Earnings = () => <div className="p-6 bg-white rounded-lg shadow"><h2 className="text-2xl font-bold">Earnings & Payout Dashboard</h2></div>;

const AppRoutes = () => {
  const { state } = useAppContext();
  
  if (state.activeRole === 'client') {
    return (
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="calendar" element={<CalendarView />} />
          <Route path="search" element={<SearchMatch />} />
          <Route path="cases" element={<CasesVault />} />
          <Route path="messages" element={<CommunicationHub />} />
          <Route path="billing" element={<Billing />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="calendar" element={<CalendarView />} />
        <Route path="crm" element={<CRM />} />
        <Route path="vault" element={<LegalVault />} />
        <Route path="earnings" element={<Earnings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
