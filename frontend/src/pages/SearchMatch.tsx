import React, { useState } from 'react';
import { MOCK_ATTORNEYS } from '../store/mockData';
import { useAppContext } from '../store/AppContext';
import { MapPin, Star, Briefcase, ChevronRight, X } from 'lucide-react';

export const SearchMatch = () => {
  const [selectedAttorney, setSelectedAttorney] = useState(null);
  
  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">Find a Lawyer</h1>
          <p className="text-slate-500">Connect with verified local legal professionals</p>
        </div>
        
        <div className="flex gap-2">
          <select className="border border-slate-300 rounded-lg px-4 py-2 bg-white text-sm focus:outline-none focus:border-emerald-500">
            <option>All Practice Areas</option>
            <option>Family Law</option>
            <option>Criminal Defense</option>
            <option>Corporate Law</option>
            <option>Immigration</option>
          </select>
          <select className="border border-slate-300 rounded-lg px-4 py-2 bg-white text-sm focus:outline-none focus:border-emerald-500">
            <option>Any Budget</option>
            <option>Under $300/hr</option>
            <option>$300 - $500/hr</option>
            <option>$500+/hr</option>
          </select>
        </div>
      </div>

      <div className="flex gap-6 flex-1 min-h-0">
        {/* Map Simulation */}
        <div className="w-1/3 bg-slate-200 rounded-xl overflow-hidden relative border border-slate-300 shadow-inner flex items-center justify-center">
          <div className="absolute inset-0 opacity-40 bg-[url('https://maps.googleapis.com/maps/api/staticmap?center=Vancouver,BC&zoom=12&size=600x800&key=MOCK')] bg-cover bg-center mix-blend-multiply"></div>
          <p className="z-10 font-medium text-slate-600 bg-white/80 px-4 py-2 rounded-lg backdrop-blur-sm">Interactive Map</p>
          
          {/* Mock Pins */}
          <div className="absolute top-1/4 left-1/3 w-4 h-4 bg-emerald-500 rounded-full border-2 border-white shadow-md"></div>
          <div className="absolute top-1/2 left-1/2 w-4 h-4 bg-emerald-500 rounded-full border-2 border-white shadow-md"></div>
          <div className="absolute bottom-1/3 right-1/4 w-4 h-4 bg-emerald-500 rounded-full border-2 border-white shadow-md"></div>
        </div>

        {/* Directory */}
        <div className="w-2/3 overflow-y-auto space-y-4 pr-2">
          {selectedAttorney ? (
            <AttorneyProfile attorney={selectedAttorney} onClose={() => setSelectedAttorney(null)} />
          ) : (
            MOCK_ATTORNEYS.map(attorney => (
              <div key={attorney.id} className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex gap-5 hover:shadow-md transition-shadow">
                <img src={attorney.avatar} alt={attorney.name} className="w-24 h-24 rounded-lg object-cover border border-slate-200" />
                <div className="flex-1">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-xl font-bold text-slate-900">{attorney.name}</h3>
                      <div className="flex items-center gap-4 mt-1 text-sm text-slate-600">
                        <span className="flex items-center gap-1"><MapPin size={14} /> {attorney.location}</span>
                        <span className="flex items-center gap-1 text-gold-600 font-medium"><Star size={14} className="fill-gold-500" /> {attorney.rating}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-lg text-slate-800">${attorney.hourlyRate}<span className="text-sm font-normal text-slate-500">/hr</span></p>
                    </div>
                  </div>
                  
                  <div className="mt-3 flex gap-2 flex-wrap">
                    {attorney.practiceAreas.map(pa => (
                      <span key={pa} className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md text-xs font-medium border border-slate-200">
                        {pa}
                      </span>
                    ))}
                  </div>
                </div>
                
                <div className="flex items-center">
                  <button 
                    onClick={() => setSelectedAttorney(attorney)}
                    className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 p-3 rounded-full transition-colors"
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

const AttorneyProfile = ({ attorney, onClose }) => {
  const { bookConsultation } = useAppContext();
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('');
  const [bookingDesc, setBookingDesc] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);

  const handleBook = () => {
    if (bookingDate && bookingTime && bookingDesc) {
      bookConsultation(attorney.id, bookingDate, bookingTime, bookingDesc);
      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        onClose();
      }, 2000);
    } else {
      alert('Please fill out all booking fields.');
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 relative animate-in slide-in-from-right-4 duration-300">
      <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600">
        <X size={24} />
      </button>

      <div className="flex gap-6 border-b border-slate-100 pb-6 mb-6">
        <img src={attorney.avatar} alt={attorney.name} className="w-32 h-32 rounded-xl object-cover border border-slate-200 shadow-sm" />
        <div>
          <h2 className="text-3xl font-bold text-slate-900">{attorney.name}</h2>
          <div className="flex gap-4 mt-2 mb-3 text-slate-600">
            <span className="flex items-center gap-1 font-medium"><Briefcase size={16} /> Attorney at Law</span>
            <span className="flex items-center gap-1"><MapPin size={16} /> {attorney.location}</span>
          </div>
          <p className="text-slate-600 leading-relaxed max-w-xl">{attorney.bio}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-8">
        <div>
          <h3 className="font-bold text-lg mb-3">Credentials & Education</h3>
          <ul className="space-y-2">
            {attorney.credentials.map((cred, i) => (
              <li key={i} className="flex items-center gap-2 text-slate-700">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div> {cred}
              </li>
            ))}
          </ul>
          
          <h3 className="font-bold text-lg mt-6 mb-3">Transparent Pricing</h3>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-slate-600">Hourly Rate</span>
              <span className="font-bold text-lg">${attorney.hourlyRate}/hr</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-600">Initial Consultation</span>
              <span className="font-bold text-lg text-emerald-600">Free (30 min)</span>
            </div>
          </div>
        </div>

        {/* Booking Widget */}
        <div className="bg-slate-800 text-white rounded-xl p-6 shadow-lg">
          <h3 className="font-bold text-lg mb-4 text-emerald-400">Book Consultation</h3>
          {showSuccess ? (
            <div className="h-full flex items-center justify-center text-center pb-8 animate-in fade-in zoom-in duration-300">
              <div>
                <div className="w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4">
                  <ChevronRight size={32} className="text-white" />
                </div>
                <h4 className="text-xl font-bold">Booking Confirmed!</h4>
                <p className="text-slate-300 mt-2">Redirecting...</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-slate-300 mb-1">Select Date</label>
                <input type="date" className="w-full bg-slate-700 border-none rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-emerald-500 outline-none" value={bookingDate} onChange={e => setBookingDate(e.target.value)} />
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1">Select Time</label>
                <select className="w-full bg-slate-700 border-none rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-emerald-500 outline-none" value={bookingTime} onChange={e => setBookingTime(e.target.value)}>
                  <option value="">Choose a time slot</option>
                  <option value="09:00">09:00 AM</option>
                  <option value="11:30">11:30 AM</option>
                  <option value="14:00">02:00 PM</option>
                  <option value="16:00">04:00 PM</option>
                </select>
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-1">Brief Description of Issue</label>
                <textarea rows={2} className="w-full bg-slate-700 border-none rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-emerald-500 outline-none placeholder-slate-400" placeholder="e.g. Need help with a separation agreement" value={bookingDesc} onChange={e => setBookingDesc(e.target.value)}></textarea>
              </div>
              <button 
                onClick={handleBook}
                className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-2.5 rounded-lg transition-colors mt-2"
              >
                Book Consultation
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
