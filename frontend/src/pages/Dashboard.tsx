import React from 'react';
import { useAppContext } from '../store/AppContext';
import { Video, Calendar, Clock, FileText, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const Dashboard = () => {
  const { state, deleteConsultation } = useAppContext();
  
  if (state.activeRole === 'client') {
    return <ClientDashboard />;
  }
  return <AttorneyDashboard />;
};

const ClientDashboard = () => {
  const { state, deleteConsultation } = useAppContext();
  const user = state.currentUser;
  
  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-xl p-8 text-white shadow-lg">
        <h1 className="text-3xl font-bold mb-2">Welcome back, {user.name.split(' ')[0]}</h1>
        <p className="text-slate-300">Your legal matters, organized and secure.</p>
        
        <div className="flex gap-4 mt-6">
          <Link to="/search" className="bg-emerald-500 hover:bg-emerald-600 px-6 py-2.5 rounded-lg font-medium transition-colors">
            Find a Lawyer
          </Link>
          <Link to="/cases" className="bg-slate-700 hover:bg-slate-600 px-6 py-2.5 rounded-lg font-medium transition-colors">
            My Vault
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Consultations */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Calendar className="text-gold-500" /> Upcoming Consultations
            </h2>
          </div>
          {state.consultations.length > 0 ? (
            <div className="space-y-4">
              {state.consultations.map(cons => (
                <div key={cons.id} className="border border-slate-100 bg-slate-50 rounded-lg p-4 flex items-center justify-between">
                  <div>
                    <p className="font-semibold">{cons.date} at {cons.time}</p>
                    <p className="text-sm text-slate-500">
                      {cons.eventType === 'memo_note' ? 'Memo / Note' :
                       cons.eventType === 'event' ? 'Upcoming Event' :
                       'Video Consultation'}
                      {cons.title && ` - ${cons.title}`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-3 py-1.5 rounded-md text-sm font-medium transition-colors">
                      {cons.eventType === 'video_call' || !cons.eventType ? 'Reschedule' : 'Edit'}
                    </button>
                    {(!cons.eventType || cons.eventType === 'video_call') && (
                      <button className="bg-emerald-500 hover:bg-emerald-600 text-white px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1">
                        <Video size={16} /> Join Video
                      </button>
                    )}
                    {cons.eventType === 'memo_note' && (
                      <button className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1">
                        View Note
                      </button>
                    )}
                    {cons.eventType === 'event' && (
                      <button className="bg-slate-700 hover:bg-slate-800 text-white px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1">
                        Details
                      </button>
                    )}
                    <button 
                      onClick={() => deleteConsultation(cons.id)}
                      className="bg-red-50 hover:bg-red-100 text-red-600 px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1 border border-red-200"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-500">No upcoming consultations.</p>
          )}
        </div>

        {/* Active Cases Tracker */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <FileText className="text-emerald-500" /> Active Cases
            </h2>
            <Link to="/cases" className="text-sm text-emerald-600 hover:underline flex items-center gap-1">
              View All <ArrowRight size={16} />
            </Link>
          </div>
          <div className="space-y-4">
            {state.cases.map(c => (
              <div key={c.id} className="border border-slate-100 rounded-lg p-4">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold">{c.title}</h3>
                  <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${
                    c.status === 'In Progress' ? 'bg-blue-100 text-blue-700' :
                    c.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' :
                    'bg-amber-100 text-amber-700'
                  }`}>
                    {c.status}
                  </span>
                </div>
                <p className="text-sm text-slate-500 mb-3 line-clamp-1">{c.description}</p>
                <div className="w-full bg-slate-200 rounded-full h-2">
                  <div className={`h-2 rounded-full ${
                    c.status === 'In Progress' ? 'bg-blue-500 w-1/2' :
                    c.status === 'Completed' ? 'bg-emerald-500 w-full' :
                    'bg-amber-500 w-1/4'
                  }`}></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const AttorneyDashboard = () => {
  const { state } = useAppContext();
  const user = state.currentUser;
  
  const pendingLeads = state.cases.filter(c => c.status === 'Pending Conflict Check');
  
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="text-slate-500 text-sm font-medium">New Intake Leads</h3>
          <p className="text-3xl font-bold mt-2 text-amber-600">{pendingLeads.length}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="text-slate-500 text-sm font-medium">Active Clients</h3>
          <p className="text-3xl font-bold mt-2 text-emerald-600">12</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="text-slate-500 text-sm font-medium">Billable Hours</h3>
          <p className="text-3xl font-bold mt-2 text-blue-600">42.5</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h3 className="text-slate-500 text-sm font-medium">Pending Earnings</h3>
          <p className="text-3xl font-bold mt-2 text-gold-600">$14,500</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-xl font-bold mb-4">Intake Pipeline</h2>
          {pendingLeads.length > 0 ? (
            <div className="space-y-4">
              {pendingLeads.map(lead => (
                <div key={lead.id} className="border border-slate-100 rounded-lg p-5 flex items-start justify-between bg-slate-50">
                  <div>
                    <h3 className="font-bold text-lg">{lead.title}</h3>
                    <p className="text-slate-600 text-sm mt-1">{lead.description}</p>
                    <p className="text-xs text-slate-400 mt-2">Requested: {new Date(lead.createdAt).toLocaleDateString()}</p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                      Accept Case
                    </button>
                    <button className="bg-white hover:bg-red-50 text-red-600 border border-red-200 px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                      Reject (Conflict)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-500">No pending leads.</p>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Clock className="text-slate-400" /> Today's Schedule
          </h2>
          <div className="space-y-4">
            {state.consultations.map(cons => (
              <div key={cons.id} className="border-l-4 border-emerald-500 pl-4 py-2">
                <p className="font-semibold text-slate-800">{cons.time}</p>
                <p className="text-sm text-slate-600">Video Consultation</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
