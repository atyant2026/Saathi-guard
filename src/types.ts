export type AppTab = 'overview' | 'assistant' | 'locate' | 'profile' | 'memory';

export type DeviceType = 'mobile' | 'laptop' | 'tablet' | 'tv';
export type DeviceStatus = 'safe' | 'lost';

export type FamilyRole = 'owner' | 'spouse' | 'child' | 'parent' | 'other';

export type MemoryCategory =
  | 'Device'
  | 'Keys & Wallet'
  | 'Documents'
  | 'Home Items'
  | 'Health & Care'
  | 'Personal Note';

export type TimetableRepeat = 'daily' | 'weekdays' | 'weekends';

export interface TimetableItem {
  id: string;
  time: string; // HH:MM (24-hour)
  title: string;
  note?: string;
  days: TimetableRepeat;
  completedDate?: string; // YYYY-MM-DD when marked done today
  updatedAt: string;
}

export interface TimetableUpdateAction {
  action: 'add' | 'update' | 'remove' | 'toggle_done';
  id?: string;
  time?: string;
  title?: string;
  note?: string;
  days?: TimetableRepeat;
  completed?: boolean;
}

export interface TimetableChangeSummary {
  action: 'add' | 'update' | 'remove' | 'toggle_done';
  summary: string;
}

export interface OwnerProfile {
  name: string;
  email: string;
  phone: string;
  homeCity: string;
  pinHash?: string;
  onboardingComplete?: boolean;
  updatedAt: string;
}

export interface LocationEntry {
  id: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  label: string;
  timestamp: string;
}

export interface ManagedDevice {
  id: string;
  name: string;
  type: DeviceType;
  ownerId: string;
  ownerName: string;
  status: DeviceStatus;
  lastLocationLabel: string;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  lastSeenAt: string;
  isCurrentDevice?: boolean;
  locationHistory: LocationEntry[];
}

export interface FamilyMember {
  id: string;
  name: string;
  role: FamilyRole;
  phone?: string;
  addedAt: string;
}

export interface MemoryItem {
  id: string;
  itemName: string;
  location: string;
  category: MemoryCategory;
  note?: string;
  source: 'manual' | 'ai';
  updatedAt: string;
}

export type ChatActionTrigger =
  | 'none'
  | 'locate_device'
  | 'open_memory'
  | 'open_family';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language?: string;
  languageName?: string;
  timestamp: string;
  savedMemories?: MemoryItem[];
  recalledMemories?: MemoryItem[];
  updatedOwnerName?: string;
  timetableChanges?: TimetableChangeSummary[];
  actionTrigger?: ChatActionTrigger;
  actionLabel?: string;
}

export interface LanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'auto', label: 'Auto-Detect', nativeLabel: 'Any language' },
  { code: 'hi-IN', label: 'Hindi / Hinglish', nativeLabel: 'हिन्दी' },
  { code: 'en-US', label: 'English', nativeLabel: 'English' },
  { code: 'bn-IN', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'ta-IN', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'te-IN', label: 'Telugu', nativeLabel: 'తెలుగు' },
  { code: 'mr-IN', label: 'Marathi', nativeLabel: 'मराठी' },
  { code: 'gu-IN', label: 'Gujarati', nativeLabel: 'ગુજરાતી' },
  { code: 'pa-IN', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ' },
  { code: 'ur-PK', label: 'Urdu', nativeLabel: 'اردو' },
  { code: 'ar-SA', label: 'Arabic', nativeLabel: 'العربية' },
  { code: 'es-ES', label: 'Spanish', nativeLabel: 'Español' },
  { code: 'fr-FR', label: 'French', nativeLabel: 'Français' },
  { code: 'ja-JP', label: 'Japanese', nativeLabel: '日本語' },
];

export const MEMORY_CATEGORIES: MemoryCategory[] = [
  'Device',
  'Keys & Wallet',
  'Documents',
  'Home Items',
  'Health & Care',
  'Personal Note',
];

export interface AppState {
  ownerProfile: OwnerProfile;
  timetable: TimetableItem[];
  devices: ManagedDevice[];
  familyMembers: FamilyMember[];
  memories: MemoryItem[];
  messages: ChatMessage[];
  preferredLanguage: string;
  voiceOutputEnabled: boolean;
  ttsVoice: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  theme: 'light' | 'dark';
  tvMode: boolean;
}
