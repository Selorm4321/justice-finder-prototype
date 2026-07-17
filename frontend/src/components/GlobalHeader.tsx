import React from 'react';
import { Scale, Bell, User as UserIcon } from 'lucide-react';
import { useAppContext } from '../store/AppContext';
import { MOCK_CLIENTS, MOCK_ATTORNEYS } from '../store/mockData';

export const GlobalHeader: React.FC = () => {
  const { state, switchRole } = useAppContext();
  
  return (
    <header className="bg-slate-900 text-white flex items-center justify-between px-6 py-4 shadow-md sticky top-0 z-50">
      <div className="flex items-center gap-2">
        <Scale className="text-emerald-400" size={28} />
        <h1 className="text-xl font-bold tracking-wide">
          Justice<span className="text-emerald-400">Finder</span>
        </h1>
      </div>
      
      <div className="flex items-center gap-6">
        <div className="flex items-center bg-slate-800 rounded-full p-1 border border-slate-700">
          <button 
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${state.activeRole === 'client' ? 'bg-emerald-500 text-white' : 'text-slate-300 hover:text-white'}`}
            onClick={() => switchRole('client')}
          >
            Client Portal
          </button>
          <button 
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${state.activeRole === 'attorney' ? 'bg-gold-500 bg-yellow-600 text-white' : 'text-slate-300 hover:text-white'}`}
            onClick={() => switchRole('attorney')}
          >
            Attorney Portal
          </button>
        </div>
        
        <div className="flex items-center gap-4">
          <button className="relative text-slate-300 hover:text-white transition-colors">
            <Bell size={20} />
            <span className="absolute -top-1 -right-1 bg-red-500 text-xs text-white w-4 h-4 flex items-center justify-center rounded-full">3</span>
          </button>
          
          <div className="flex items-center gap-2 cursor-pointer">
            <img 
              src={state.currentUser.avatar} 
              alt={state.currentUser.name} 
              className="w-8 h-8 rounded-full border border-slate-600 object-cover"
            />
            <span className="text-sm font-medium hidden md:block">{state.currentUser.name}</span>
          </div>
        </div>
      </div>
    </header>
  );
};
