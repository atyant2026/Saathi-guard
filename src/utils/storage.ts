import type { AppState } from '../types';
import { detectCurrentDeviceType } from './crypto';
import { buildPersonalizedGreeting, sortTimetable } from './timetable';

const STORAGE_KEY = 'saathi_guard_state_v2';
const LEGACY_STORAGE_KEY = 'saathi_guard_state_v1';

export const HERO_HUB_IMAGE = '/src/assets/images/family_device_hub_1798000219360.jpg';

const DUMMY_NAMES = new Set(['rajesh sharma', 'sunita sharma', 'aarav sharma']);
export const DEFAULT_PROFILE_NAME = 'Atyant';

export function createDefaultState(): AppState {
  const now = new Date().toISOString();
  const currentType = detectCurrentDeviceType();

  return {
    ownerProfile: {
      name: DEFAULT_PROFILE_NAME,
      email: '',
      phone: '',
      homeCity: '',
      pinHash: undefined,
      onboardingComplete: true,
      updatedAt: '',
    },
    timetable: [],
    devices: [
      {
        id: 'dev-mobile-1',
        name: 'My Mobile',
        type: 'mobile',
        ownerId: 'owner',
        ownerName: DEFAULT_PROFILE_NAME,
        status: 'safe',
        lastLocationLabel: 'Not pinned yet — click Pin Live GPS to locate',
        latitude: null,
        longitude: null,
        accuracy: null,
        lastSeenAt: now,
        isCurrentDevice: currentType === 'mobile',
        locationHistory: [],
      },
      {
        id: 'dev-laptop-1',
        name: 'My Laptop',
        type: 'laptop',
        ownerId: 'owner',
        ownerName: DEFAULT_PROFILE_NAME,
        status: 'safe',
        lastLocationLabel: 'No GPS pin yet',
        latitude: null,
        longitude: null,
        accuracy: null,
        lastSeenAt: now,
        isCurrentDevice: currentType === 'laptop',
        locationHistory: [],
      },
      {
        id: 'dev-tablet-1',
        name: 'My Tablet',
        type: 'tablet',
        ownerId: 'owner',
        ownerName: DEFAULT_PROFILE_NAME,
        status: 'safe',
        lastLocationLabel: 'No GPS pin yet',
        latitude: null,
        longitude: null,
        accuracy: null,
        lastSeenAt: now,
        isCurrentDevice: currentType === 'tablet',
        locationHistory: [],
      },
      {
        id: 'dev-tv-1',
        name: 'Smart TV',
        type: 'tv',
        ownerId: 'owner',
        ownerName: DEFAULT_PROFILE_NAME,
        status: 'safe',
        lastLocationLabel: 'No GPS pin yet',
        latitude: null,
        longitude: null,
        accuracy: null,
        lastSeenAt: now,
        isCurrentDevice: currentType === 'tv',
        locationHistory: [],
      },
    ],
    familyMembers: [],
    memories: [],
    messages: [
      {
        id: 'msg-welcome',
        role: 'assistant',
        text: buildPersonalizedGreeting(DEFAULT_PROFILE_NAME, []),
        language: 'hi-IN',
        languageName: 'Hinglish',
        timestamp: now,
        actionTrigger: 'open_family',
        actionLabel: 'Change Name / Setup Profile',
      },
    ],
    preferredLanguage: 'auto',
    voiceOutputEnabled: false,
    ttsVoice: 'Kore',
    theme: 'light',
    tvMode: false,
  };
}

export function loadStoredState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (parsed && parsed.ownerProfile && Array.isArray(parsed.devices)) {
        const base = createDefaultState();
        const rawName = (parsed.ownerProfile.name || '').trim();
        const resolvedName =
          !rawName || DUMMY_NAMES.has(rawName.toLowerCase()) ? DEFAULT_PROFILE_NAME : rawName;
        const timetable = Array.isArray(parsed.timetable) ? sortTimetable(parsed.timetable) : [];
        const cleanedContacts = Array.isArray(parsed.familyMembers)
          ? parsed.familyMembers.filter((m) => m?.name && !DUMMY_NAMES.has(m.name.toLowerCase().trim()))
          : [];
        const devices = parsed.devices.map((d) =>
          d.ownerId === 'owner' &&
          (!d.ownerName || d.ownerName === 'You' || DUMMY_NAMES.has(d.ownerName.toLowerCase().trim()))
            ? { ...d, ownerName: resolvedName }
            : d,
        );
        const loadedMessages =
          Array.isArray(parsed.messages) && parsed.messages.length > 0
            ? parsed.messages.map((m) =>
                m.id === 'msg-welcome' &&
                m.role === 'assistant' &&
                !m.text.toLowerCase().includes(resolvedName.toLowerCase())
                  ? {
                      ...m,
                      text: buildPersonalizedGreeting(resolvedName, timetable),
                      actionLabel: 'Change Name / Setup Profile',
                    }
                  : m,
              )
            : base.messages;
        return {
          ...base,
          ...parsed,
          ownerProfile: {
            ...base.ownerProfile,
            ...parsed.ownerProfile,
            name: resolvedName,
            onboardingComplete: true,
          },
          devices,
          timetable,
          familyMembers: cleanedContacts,
          memories: Array.isArray(parsed.memories) ? parsed.memories : [],
          messages: loadedMessages,
        };
      }
    }

    // Migrate non-dummy user memories/devices from v1 if present
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<AppState>;
      const base = createDefaultState();
      if (Array.isArray(legacy.memories)) {
        base.memories = legacy.memories;
      }
      if (Array.isArray(legacy.familyMembers)) {
        base.familyMembers = legacy.familyMembers
          .filter((m) => m?.name && !DUMMY_NAMES.has(m.name.toLowerCase().trim()))
          .map((m) => ({
            id: m.id,
            name: m.name,
            role: m.role,
            phone: m.phone,
            addedAt: m.addedAt,
          }));
      }
      if (typeof legacy.preferredLanguage === 'string') {
        base.preferredLanguage = legacy.preferredLanguage;
      }
      if (legacy.theme === 'dark' || legacy.theme === 'light') {
        base.theme = legacy.theme;
      }
      if (typeof legacy.tvMode === 'boolean') {
        base.tvMode = legacy.tvMode;
      }
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      saveStoredState(base);
      return base;
    }

    return null;
  } catch {
    return null;
  }
}

export function saveStoredState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
