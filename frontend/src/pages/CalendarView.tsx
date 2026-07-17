import React, { useState, useEffect } from 'react';
import { useAppContext } from '../store/AppContext';
import { ChevronLeft, ChevronRight, X, Calendar as CalendarIcon, Clock, Trash2 } from 'lucide-react';

export const CalendarView = () => {
  const { state, addConsultation, deleteConsultation } = useAppContext();
  
  // Current time state for the header
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000); // update every second
    return () => clearInterval(timer);
  }, []);
  
  // Basic calendar state (for prototype simplicity, defaulting to current month/year)
  const today = new Date();
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState('');
  
  // Form state
  const [eventTime, setEventTime] = useState('09:00');
  const [eventTitle, setEventTitle] = useState('');
  const [eventDesc, setEventDesc] = useState('');
  const [eventType, setEventType] = useState<'video_call' | 'memo_note' | 'event'>('video_call');

  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
  };

  const handleDayClick = (day: number) => {
    const formattedDate = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setSelectedDate(formattedDate);
    setEventTitle('');
    setEventDesc('');
    setIsModalOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (eventTitle && eventTime) {
      addConsultation(selectedDate, eventTime, eventTitle, eventDesc, eventType);
      setIsModalOpen(false);
    }
  };

  // Helper to format date header
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-sm border border-slate-200">
      {/* Calendar Header */}
      <div className="p-6 border-b border-slate-200 flex justify-between items-center bg-slate-50 rounded-t-xl">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <CalendarIcon className="text-emerald-500" />
            {monthNames[currentMonth]} {currentYear}
          </h2>
          <p className="text-sm font-medium text-slate-500 mt-1 flex items-center gap-1.5">
            <Clock size={14} />
            {now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} at {now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={handlePrevMonth} className="p-2 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">
            <ChevronLeft size={20} />
          </button>
          <button onClick={handleNextMonth} className="p-2 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors">
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="flex-1 p-6">
        <div className="grid grid-cols-7 gap-4 mb-4">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div key={day} className="text-center font-semibold text-slate-500">{day}</div>
          ))}
        </div>
        
        <div className="grid grid-cols-7 gap-4 auto-rows-fr">
          {/* Empty slots for days before 1st */}
          {Array.from({ length: firstDayOfMonth }).map((_, i) => (
            <div key={`empty-${i}`} className="min-h-[100px] rounded-lg bg-slate-50/50 border border-transparent"></div>
          ))}
          
          {/* Days of the month */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const formattedDate = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            
            // Find events for this day
            const dayEvents = state.consultations.filter(c => c.date === formattedDate);
            
            return (
              <div 
                key={day} 
                onClick={() => handleDayClick(day)}
                className="min-h-[100px] border border-slate-200 rounded-lg p-2 cursor-pointer hover:border-emerald-400 hover:shadow-sm transition-all bg-white relative group"
              >
                <span className="text-slate-600 font-medium inline-block mb-1">{day}</span>
                
                <div className="space-y-1">
                  {dayEvents.map(event => (
                    <div key={event.id} className="text-xs p-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded truncate relative group/event">
                      <strong>{event.time}</strong> - {event.title || 'Consultation'}
                      
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteConsultation(event.id);
                        }}
                        className="absolute right-1 top-1 text-red-500 bg-red-50 p-0.5 rounded shadow-sm opacity-0 group-hover/event:opacity-100 hover:bg-red-100 transition-opacity"
                        title="Delete Event"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
                
                <div className="absolute inset-0 bg-emerald-500/5 opacity-0 group-hover:opacity-100 rounded-lg pointer-events-none transition-opacity flex items-center justify-center">
                  <span className="text-emerald-600 text-sm font-medium bg-white px-2 py-1 rounded shadow-sm opacity-0 group-hover:opacity-100">
                    + Add Event
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Event Entry Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="text-xl font-bold text-slate-800">New Event / Task</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X size={24} />
              </button>
            </div>
            
            <form onSubmit={handleSaveEvent} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
                  <input 
                    type="date" 
                    value={selectedDate} 
                    onChange={e => setSelectedDate(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1 flex items-center gap-1">
                    <Clock size={16} /> Time
                  </label>
                  <input 
                    type="time" 
                    value={eventTime} 
                    onChange={e => setEventTime(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                    required
                  />
                </div>
              </div>
              
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Event Type</label>
                  <select 
                    value={eventType} 
                    onChange={e => setEventType(e.target.value as any)}
                    className="w-full border border-slate-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-emerald-500 outline-none bg-white"
                  >
                    <option value="video_call">Video Consultation</option>
                    <option value="memo_note">Memo / Note</option>
                    <option value="event">Upcoming Event / Appointment</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Event Title</label>
                <input 
                  type="text" 
                  value={eventTitle} 
                  onChange={e => setEventTitle(e.target.value)}
                  placeholder="e.g. Discovery Meeting, Submit Documents"
                  className="w-full border border-slate-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Description (Optional)</label>
                <textarea 
                  rows={3}
                  value={eventDesc} 
                  onChange={e => setEventDesc(e.target.value)}
                  placeholder="Add any extra details here..."
                  className="w-full border border-slate-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
                ></textarea>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2 rounded-lg text-slate-600 font-medium hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-emerald-500 text-white font-medium hover:bg-emerald-600 transition-colors shadow-sm"
                >
                  Save to Calendar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
