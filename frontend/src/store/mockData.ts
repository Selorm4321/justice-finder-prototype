export type Role = 'client' | 'attorney';

export interface User {
  id: string;
  name: string;
  role: Role;
  avatar: string;
}

export interface AttorneyProfile extends User {
  role: 'attorney';
  practiceAreas: string[];
  hourlyRate: number;
  rating: number;
  location: string;
  bio: string;
  credentials: string[];
}

export interface Case {
  id: string;
  clientId: string;
  attorneyId: string | null;
  status: 'Pending Conflict Check' | 'In Progress' | 'Completed';
  title: string;
  description: string;
  createdAt: string;
}

export interface Consultation {
  id: string;
  caseId: string;
  date: string;
  time: string;
  title?: string;
  description?: string;
  eventType?: 'video_call' | 'memo_note' | 'event';
  status: 'scheduled' | 'completed' | 'cancelled';
  createdAt?: string;
}

export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  timestamp: string;
}

export interface Document {
  id: string;
  caseId: string;
  name: string;
  type: string;
  url: string;
  uploadedBy: string;
  createdAt?: string;
}

export const MOCK_ATTORNEYS: AttorneyProfile[] = [
  {
    id: 'a1',
    name: 'Sarah Jenkins',
    role: 'attorney',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?ixlib=rb-1.2.1&auto=format&fit=crop&w=256&q=80',
    practiceAreas: ['Family Law', 'Divorce'],
    hourlyRate: 350,
    rating: 4.9,
    location: 'Vancouver, BC',
    bio: 'Expert in high-net-worth family law cases with 15 years of experience.',
    credentials: ['JD, University of British Columbia', 'BC Bar Association Member']
  },
  {
    id: 'a2',
    name: 'Marcus Chen',
    role: 'attorney',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-1.2.1&auto=format&fit=crop&w=256&q=80',
    practiceAreas: ['Criminal Defense'],
    hourlyRate: 400,
    rating: 4.8,
    location: 'Richmond, BC',
    bio: 'Dedicated criminal defense attorney focused on protecting your rights.',
    credentials: ['JD, Osgoode Hall', 'Former Crown Prosecutor']
  },
  {
    id: 'a3',
    name: 'Emily Ross',
    role: 'attorney',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?ixlib=rb-1.2.1&auto=format&fit=crop&w=256&q=80',
    practiceAreas: ['Corporate Law', 'Immigration'],
    hourlyRate: 450,
    rating: 5.0,
    location: 'Burnaby, BC',
    bio: 'Corporate structuring and business immigration specialist.',
    credentials: ['LLM, University of Toronto']
  },
  {
    id: 'a4',
    name: 'David Okafor',
    role: 'attorney',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?ixlib=rb-1.2.1&auto=format&fit=crop&w=256&q=80',
    practiceAreas: ['Immigration', 'Family Law'],
    hourlyRate: 300,
    rating: 4.7,
    location: 'Surrey, BC',
    bio: 'Compassionate advocate for families and newcomers.',
    credentials: ['JD, University of Victoria']
  }
];

export const MOCK_CLIENTS: User[] = [
  {
    id: 'c1',
    name: 'Alice Vance',
    role: 'client',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?ixlib=rb-1.2.1&auto=format&fit=crop&w=256&q=80'
  },
  {
    id: 'c2',
    name: 'John Doe',
    role: 'client',
    avatar: 'https://images.unsplash.com/photo-1599566150163-29194dcaad36?ixlib=rb-1.2.1&auto=format&fit=crop&w=256&q=80'
  }
];

export const MOCK_CASES: Case[] = [
  {
    id: 'case1',
    clientId: 'c1',
    attorneyId: 'a1',
    status: 'In Progress',
    title: 'Divorce Settlement',
    description: 'Seeking equitable division of family property.',
    createdAt: '2026-06-15T10:00:00Z'
  },
  {
    id: 'case2',
    clientId: 'c2',
    attorneyId: null,
    status: 'Pending Conflict Check',
    title: 'Business Incorporation',
    description: 'Need help incorporating a new startup.',
    createdAt: '2026-07-10T14:30:00Z'
  }
];

export const MOCK_CONSULTATIONS: Consultation[] = [
  {
    id: 'cons1',
    caseId: 'case1',
    date: '2026-07-20',
    time: '14:00',
    status: 'scheduled'
  }
];

export const MOCK_MESSAGES: Message[] = [
  {
    id: 'm1',
    senderId: 'c1',
    receiverId: 'a1',
    text: 'Hello Sarah, I uploaded the documents you requested.',
    timestamp: '2026-07-15T09:00:00Z'
  },
  {
    id: 'm2',
    senderId: 'a1',
    receiverId: 'c1',
    text: 'Thank you Alice. I will review them before our consultation.',
    timestamp: '2026-07-15T09:15:00Z'
  }
];

export const MOCK_DOCUMENTS: Document[] = [
  {
    id: 'doc1',
    caseId: 'case1',
    name: 'contract_draft.pdf',
    type: 'application/pdf',
    url: '#',
    uploadedBy: 'c1'
  },
  {
    id: 'doc2',
    caseId: 'case1',
    name: 'evidence_photo.jpg',
    type: 'image/jpeg',
    url: '#',
    uploadedBy: 'c1'
  }
];
