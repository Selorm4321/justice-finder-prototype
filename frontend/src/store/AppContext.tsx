import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { Role, User, AttorneyProfile, Case, Consultation, Message, Document } from './mockData';
import { MOCK_ATTORNEYS, MOCK_CLIENTS, MOCK_CASES, MOCK_CONSULTATIONS, MOCK_MESSAGES, MOCK_DOCUMENTS } from './mockData';

interface AppState {
  activeRole: Role;
  currentUser: User | AttorneyProfile;
  cases: Case[];
  consultations: Consultation[];
  messages: Message[];
  documents: Document[];
}

interface AppContextType {
  state: AppState;
  switchRole: (role: Role) => void;
  bookConsultation: (attorneyId: string, date: string, time: string, description: string) => void;
  sendMessage: (receiverId: string, text: string) => void;
  updateCaseStatus: (caseId: string, status: Case['status']) => void;
  addDocument: (doc: Omit<Document, 'id' | 'createdAt'>) => void;
  addConsultation: (date: string, time: string, title: string, description: string, eventType: 'video_call' | 'memo_note' | 'event') => void;
  deleteConsultation: (id: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEY = 'justice_finder_prototype_state';

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Initialize from localStorage if available, otherwise use mock data
  const [state, setState] = useState<AppState>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved state', e);
      }
    }
    return {
      activeRole: 'client',
      currentUser: MOCK_CLIENTS[0], // default client
      cases: [...MOCK_CASES],
      consultations: [...MOCK_CONSULTATIONS],
      messages: [...MOCK_MESSAGES],
      documents: [...MOCK_DOCUMENTS],
    };
  });

  // Save to localStorage whenever state changes
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const switchRole = (role: Role) => {
    setState(prev => ({
      ...prev,
      activeRole: role,
      currentUser: role === 'client' ? MOCK_CLIENTS[0] : MOCK_ATTORNEYS[0]
    }));
  };

  const bookConsultation = (attorneyId: string, date: string, time: string, description: string) => {
    const newCaseId = `case_${Date.now()}`;
    const newCase: Case = {
      id: newCaseId,
      clientId: state.currentUser.id,
      attorneyId: attorneyId,
      status: 'Pending Conflict Check',
      title: 'New Consultation Request',
      description,
      createdAt: new Date().toISOString()
    };
    
    const newConsultation: Consultation = {
      id: `cons_${Date.now()}`,
      caseId: 'general',
      date,
      time,
      status: 'scheduled',
      createdAt: new Date().toISOString()
    };

    setState(prev => ({
      ...prev,
      cases: [...prev.cases, newCase],
      consultations: [...prev.consultations, newConsultation]
    }));
  };

  const sendMessage = (receiverId: string, text: string) => {
    const newMsg: Message = {
      id: `m_${Date.now()}`,
      senderId: state.currentUser.id,
      receiverId,
      text,
      timestamp: new Date().toISOString()
    };
    setState(prev => ({
      ...prev,
      messages: [...prev.messages, newMsg]
    }));
  };

  const updateCaseStatus = (caseId: string, status: Case['status']) => {
    setState(prev => ({
      ...prev,
      cases: prev.cases.map(c => c.id === caseId ? { ...c, status } : c)
    }));
  };

  const addDocument = (doc: Omit<Document, 'id' | 'createdAt'>) => {
    setState(prev => ({
      ...prev,
      documents: [...prev.documents, { ...doc, id: `doc_${Date.now()}`, createdAt: new Date().toISOString() }]
    }));
  };

  const addConsultation = (date: string, time: string, title: string, description: string, eventType: 'video_call' | 'memo_note' | 'event' = 'video_call') => {
    const newConsultation: Consultation = {
      id: `cons_${Date.now()}`,
      caseId: state.cases[0]?.id || 'general',
      date,
      time,
      title,
      description,
      eventType,
      status: 'scheduled',
      createdAt: new Date().toISOString()
    };

    setState(prev => ({
      ...prev,
      consultations: [...prev.consultations, newConsultation]
    }));
  };

  const deleteConsultation = (id: string) => {
    setState(prev => ({
      ...prev,
      consultations: prev.consultations.filter(c => c.id !== id)
    }));
  };

  return (
    <AppContext.Provider value={{ state, switchRole, bookConsultation, sendMessage, updateCaseStatus, addDocument, addConsultation, deleteConsultation }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};
