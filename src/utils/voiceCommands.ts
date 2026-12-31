import type { AppTab, FamilyMember } from '../types';

export interface ExternalLaunchLink {
  name: string;
  url: string;
  spokenConfirm: string;
  isPhoneCall?: boolean;
  contactLabel?: string;
}

export type QuickCommandResult =
  | { type: 'navigate'; tab: AppTab; spokenConfirm: string; label: string }
  | { type: 'pin_gps'; spokenConfirm: string; label: string }
  | { type: 'toggle_tv'; enable?: boolean; spokenConfirm: string; label: string }
  | { type: 'toggle_theme'; theme: 'light' | 'dark'; spokenConfirm: string; label: string }
  | { type: 'toggle_gesture'; enable?: boolean; spokenConfirm: string; label: string }
  | { type: 'stop_speaking'; spokenConfirm: string; label: string }
  | { type: 'external_app'; link: ExternalLaunchLink; label: string }
  | { type: 'info_reply'; spokenConfirm: string; label: string };

export interface VoiceCommandCatalogItem {
  category: 'Smart Launcher' | 'Navigation' | 'Device Controls';
  label: string;
  examples: string;
  testPhrase: string;
}

export const VOICE_COMMAND_CATALOG: VoiceCommandCatalogItem[] = [
  {
    category: 'Smart Launcher',
    label: 'Open YouTube',
    examples: '"Saathi open YouTube" · "YouTube kholo"',
    testPhrase: 'open youtube',
  },
  {
    category: 'Smart Launcher',
    label: 'Open WhatsApp',
    examples: '"Saathi open WhatsApp" · "WhatsApp kholo"',
    testPhrase: 'open whatsapp',
  },
  {
    category: 'Smart Launcher',
    label: 'Open Google Maps',
    examples: '"Saathi open Maps" · "Maps kholo"',
    testPhrase: 'open maps',
  },
  {
    category: 'Smart Launcher',
    label: 'Call Number or Contact',
    examples: '"Saathi call 112" · "call mom" · "wife ko call karo"',
    testPhrase: 'call 112',
  },
  {
    category: 'Smart Launcher',
    label: 'Google Search',
    examples: '"Saathi search Google for weather"',
    testPhrase: 'search google for nearest hospital',
  },
  {
    category: 'Navigation',
    label: 'Find Device Location',
    examples: '"Saathi locate mobile" · "mobile kaha hai"',
    testPhrase: 'locate my mobile',
  },
  {
    category: 'Device Controls',
    label: 'Pin Live GPS Now',
    examples: '"Saathi pin location" · "current location save karo"',
    testPhrase: 'pin live location',
  },
  {
    category: 'Device Controls',
    label: 'Air Gesture Mode',
    examples: '"Saathi air gesture on" · "gesture control off"',
    testPhrase: 'air gesture on',
  },
  {
    category: 'Navigation',
    label: 'Open Memory Vault',
    examples: '"Saathi open memory" · "memory vault kholo"',
    testPhrase: 'open memory vault',
  },
  {
    category: 'Navigation',
    label: 'Open My Profile',
    examples: '"Saathi open profile" · "family contacts dikhao"',
    testPhrase: 'open profile',
  },
  {
    category: 'Device Controls',
    label: 'Smart TV / Dark Mode',
    examples: '"Saathi TV mode on" · "dark mode"',
    testPhrase: 'tv mode on',
  },
];

const WAKE_WORD_PATTERNS: RegExp[] = [
  /^(?:hey|hi|hello|ok|okay|oye|sun|suno|अरे|हे|ओके|हेलो)?\s*(?:saathi|saathii|sathi|saati|sathy|साथी)\b[\s,:.!?-]*/i,
];

export function extractWakeCommand(transcript: string): string | null {
  const cleaned = transcript.trim();
  if (!cleaned) return null;

  for (const regex of WAKE_WORD_PATTERNS) {
    const match = cleaned.match(regex);
    if (match) {
      return cleaned.slice(match[0].length).trim();
    }
  }

  const midRegex = /\b(?:hey\s+saathi|ok\s+saathi|hey\s+sathi|saathi|sathi|साथी)\b[\s,:.!?-]*/i;
  const midMatch = cleaned.match(midRegex);
  if (midMatch && typeof midMatch.index === 'number') {
    const after = cleaned.slice(midMatch.index + midMatch[0].length).trim();
    if (after.length > 0 || cleaned.length <= 20) {
      return after;
    }
  }

  return null;
}

function includesAny(text: string, phrases: string[]): boolean {
  return phrases.some((p) => text.includes(p));
}

export function launchSmartLink(link: ExternalLaunchLink): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const a = document.createElement('a');
    a.href = link.url;
    if (link.isPhoneCall) {
      a.target = '_self';
    } else {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    return false;
  }
}

function sanitizeDialableNumber(raw: string): string {
  const cleaned = raw.trim().replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+')) {
    return `+${cleaned.slice(1).replace(/\D/g, '')}`;
  }
  return cleaned.replace(/\D/g, '');
}

function extractCallTarget(rawText: string): string | null {
  const trimmed = rawText.trim();

  const enMatch = trimmed.match(/^(?:please\s+)?(?:call|dial|phone|ring)\s+(?:to\s+)?(.+)$/i);
  if (enMatch?.[1]) return enMatch[1].trim();

  const hiPostMatch = trimmed.match(
    /^(.+?)\s+(?:ko|par|pe)\s+(?:call|phone)\s*(?:karo|kar\s*do|laga\s*do|lagao|milao)?$/i,
  );
  if (hiPostMatch?.[1]) return hiPostMatch[1].trim();

  const devPostMatch = trimmed.match(/^(.+?)\s+(?:को|पर|पे)\s*(?:कॉल|फोन)\s*(?:करो|कर\s*दो|लगाओ)?$/i);
  if (devPostMatch?.[1]) return devPostMatch[1].trim();

  const devPreMatch = trimmed.match(/^(?:कॉल|फोन)\s+(?:करो\s+)?(.+)$/i);
  if (devPreMatch?.[1]) return devPreMatch[1].trim();

  return null;
}

function resolveFamilyContact(target: string, familyMembers: FamilyMember[]): FamilyMember | null {
  const q = target.toLowerCase().trim();
  if (!q) return null;

  const byName = familyMembers.find((m) => {
    const full = m.name.toLowerCase();
    const first = full.split(/\s+/)[0] || '';
    return full.includes(q) || (first.length > 0 && q.includes(first));
  });
  if (byName) return byName;

  if (includesAny(q, ['wife', 'spouse', 'biwi', 'patni', 'husband', 'pati', 'पत्नी', 'पति'])) {
    return familyMembers.find((m) => m.role === 'spouse') || null;
  }
  if (includesAny(q, ['mom', 'mummy', 'mother', 'maa', 'papa', 'dad', 'father', 'parent', 'माँ', 'पापा'])) {
    return familyMembers.find((m) => m.role === 'parent') || null;
  }
  if (includesAny(q, ['child', 'kid', 'son', 'daughter', 'beta', 'beti', 'baccha', 'bacche', 'बेटा', 'बेटी'])) {
    return familyMembers.find((m) => m.role === 'child') || null;
  }

  return null;
}

export function matchQuickCommand(
  rawCommand: string,
  familyMembers: FamilyMember[] = [],
): QuickCommandResult | null {
  const text = rawCommand.toLowerCase().trim();
  if (!text) return null;

  if (
    includesAny(text, [
      'stop speaking',
      'stop talking',
      'be quiet',
      'shut up',
      'chup ho jao',
      'chup raho',
      'ruk jao',
      'awaz band',
      'रुक जाओ',
      'चुप हो जाओ',
    ])
  ) {
    return {
      type: 'stop_speaking',
      label: 'Stopped Speaking',
      spokenConfirm: '',
    };
  }

  if (includesAny(text, ['call police', 'police ko call', 'emergency 112', 'call emergency', 'पुलिस को कॉल', 'इमरजेंसी कॉल'])) {
    return {
      type: 'external_app',
      label: 'Calling Emergency 112',
      link: {
        name: 'Emergency 112',
        url: 'tel:112',
        isPhoneCall: true,
        contactLabel: '112',
        spokenConfirm: 'Emergency number 112 dial kar raha hoon.',
      },
    };
  }

  const callTarget = extractCallTarget(rawCommand);
  if (callTarget) {
    const cleanedTarget = callTarget.replace(/[.?!,]+$/g, '').trim();
    const digits = sanitizeDialableNumber(cleanedTarget);
    if (digits.replace(/\D/g, '').length >= 3) {
      return {
        type: 'external_app',
        label: `Calling ${digits}`,
        link: {
          name: digits,
          url: `tel:${digits}`,
          isPhoneCall: true,
          contactLabel: digits,
          spokenConfirm: `${digits} par call laga raha hoon.`,
        },
      };
    }

    const matchedMember = resolveFamilyContact(cleanedTarget, familyMembers);
    if (matchedMember) {
      const memberDigits = sanitizeDialableNumber(matchedMember.phone || '');
      if (memberDigits.replace(/\D/g, '').length >= 3) {
        return {
          type: 'external_app',
          label: `Calling ${matchedMember.name}`,
          link: {
            name: matchedMember.name,
            url: `tel:${memberDigits}`,
            isPhoneCall: true,
            contactLabel: memberDigits,
            spokenConfirm: `${matchedMember.name} ko call laga raha hoon.`,
          },
        };
      }
      return {
        type: 'info_reply',
        label: `No number saved for ${matchedMember.name}`,
        spokenConfirm: `${matchedMember.name} ka phone number save nahi hai. Profile tab mein unka number add kar dijiye.`,
      };
    }

    return {
      type: 'info_reply',
      label: `Contact "${cleanedTarget}" not found`,
      spokenConfirm: `${cleanedTarget} aapke saved contacts mein nahi mila. Profile tab mein unka naam aur number add karein.`,
    };
  }

  const searchMatch = rawCommand
    .trim()
    .match(/^(?:search(?:\s+google)?(?:\s+for)?|google\s+par\s+search\s+karo|google\s+search)\s+(.+)$/i);
  if (searchMatch?.[1]) {
    const query = searchMatch[1].trim();
    return {
      type: 'external_app',
      label: `Google Search: ${query}`,
      link: {
        name: `Google (${query.slice(0, 18)})`,
        url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
        spokenConfirm: `Google par "${query}" search khol raha hoon.`,
      },
    };
  }

  if (includesAny(text, ['open youtube', 'youtube kholo', 'यूट्यूब खोलो', 'launch youtube', 'start youtube'])) {
    return {
      type: 'external_app',
      label: 'Opening YouTube',
      link: {
        name: 'YouTube',
        url: 'https://www.youtube.com',
        spokenConfirm: 'YouTube khol raha hoon.',
      },
    };
  }

  if (includesAny(text, ['open whatsapp', 'whatsapp kholo', 'व्हाट्सएप खोलो', 'launch whatsapp', 'start whatsapp'])) {
    return {
      type: 'external_app',
      label: 'Opening WhatsApp',
      link: {
        name: 'WhatsApp',
        url: 'https://web.whatsapp.com',
        spokenConfirm: 'WhatsApp khol raha hoon.',
      },
    };
  }

  if (
    includesAny(text, [
      'open google maps',
      'open maps',
      'open map',
      'maps kholo',
      'google maps kholo',
      'google map kholo',
      'मैप्स खोलो',
      'launch maps',
    ])
  ) {
    return {
      type: 'external_app',
      label: 'Opening Google Maps',
      link: {
        name: 'Google Maps',
        url: 'https://maps.google.com',
        spokenConfirm: 'Google Maps khol raha hoon.',
      },
    };
  }

  if (includesAny(text, ['open instagram', 'instagram kholo', 'इंस्टाग्राम खोलो'])) {
    return {
      type: 'external_app',
      label: 'Opening Instagram',
      link: {
        name: 'Instagram',
        url: 'https://www.instagram.com',
        spokenConfirm: 'Instagram khol raha hoon.',
      },
    };
  }

  if (includesAny(text, ['open gmail', 'open email', 'gmail kholo', 'email kholo', 'जीमेल खोलो'])) {
    return {
      type: 'external_app',
      label: 'Opening Gmail',
      link: {
        name: 'Gmail',
        url: 'https://mail.google.com',
        spokenConfirm: 'Gmail khol raha hoon.',
      },
    };
  }

  if (includesAny(text, ['open facebook', 'facebook kholo', 'फेसबुक खोलो'])) {
    return {
      type: 'external_app',
      label: 'Opening Facebook',
      link: {
        name: 'Facebook',
        url: 'https://www.facebook.com',
        spokenConfirm: 'Facebook khol raha hoon.',
      },
    };
  }

  if (includesAny(text, ['air gesture on', 'gesture mode on', 'gesture control on', 'enable gesture', 'हाथ इशारा चालू'])) {
    return {
      type: 'toggle_gesture',
      enable: true,
      label: 'Air Gesture Control On',
      spokenConfirm: 'Air Gesture Control chalu ho gaya hai. Camera ke saamne haath left ya right hila kar tab badlein.',
    };
  }
  if (includesAny(text, ['air gesture off', 'gesture mode off', 'gesture control off', 'disable gesture', 'हाथ इशारा बंद'])) {
    return {
      type: 'toggle_gesture',
      enable: false,
      label: 'Air Gesture Control Off',
      spokenConfirm: 'Air Gesture Control band kar diya hai.',
    };
  }

  if (
    includesAny(text, [
      'pin live location',
      'pin location',
      'save my location',
      'track my location now',
      'gps lagao',
      'current location save',
      'live location pin',
      'लोकेशन सेव करो',
    ])
  ) {
    return {
      type: 'pin_gps',
      label: 'Pinning Live GPS',
      spokenConfirm: 'Main aapki live GPS location record kar raha hoon.',
    };
  }

  if (includesAny(text, ['tv mode on', 'tv view on', 'smart tv mode', 'enable tv', 'टीवी मोड चालू'])) {
    return {
      type: 'toggle_tv',
      enable: true,
      label: 'TV View Enabled',
      spokenConfirm: 'Smart TV bada view chalu kar diya hai.',
    };
  }
  if (includesAny(text, ['tv mode off', 'tv view off', 'disable tv', 'normal view', 'टीवी मोड बंद'])) {
    return {
      type: 'toggle_tv',
      enable: false,
      label: 'TV View Disabled',
      spokenConfirm: 'Normal screen view wapas laga diya hai.',
    };
  }

  if (includesAny(text, ['dark mode', 'night mode', 'अंधेरा मोड', 'डार्क मोड'])) {
    return {
      type: 'toggle_theme',
      theme: 'dark',
      label: 'Dark Mode Enabled',
      spokenConfirm: 'Dark mode on kar diya hai.',
    };
  }
  if (includesAny(text, ['light mode', 'day mode', 'लाइट मोड'])) {
    return {
      type: 'toggle_theme',
      theme: 'light',
      label: 'Light Mode Enabled',
      spokenConfirm: 'Light mode on kar diya hai.',
    };
  }

  if (
    includesAny(text, [
      'open memory',
      'memory vault',
      'open vault',
      'memory kholo',
      'vault kholo',
      'मेमोरी खोलो',
      'मेमोरी वॉल्ट',
    ])
  ) {
    return {
      type: 'navigate',
      tab: 'memory',
      label: 'Opened Memory Vault',
      spokenConfirm: 'AI Memory Vault khol diya hai.',
    };
  }

  if (
    includesAny(text, [
      'open profile',
      'my profile',
      'open family',
      'open contacts',
      'profile kholo',
      'family contacts dikhao',
      'प्रोफाइल खोलो',
      'परिवार दिखाओ',
    ])
  ) {
    return {
      type: 'navigate',
      tab: 'profile',
      label: 'Opened My Profile',
      spokenConfirm: 'Aapka Profile aur Family Contacts page khol diya hai.',
    };
  }

  if (
    includesAny(text, [
      'open locate',
      'open locator',
      'locate mobile',
      'locate my mobile',
      'find my phone',
      'locate phone',
      'map kholo',
      'location dikhao',
      'लोकेशन दिखाओ',
      'फोन ढूंढो',
      'मैप खोलो',
    ])
  ) {
    return {
      type: 'navigate',
      tab: 'locate',
      label: 'Opened Device Locator',
      spokenConfirm: 'Device Locator khol diya hai. Yahan aap live GPS dekh sakte hain.',
    };
  }

  if (
    includesAny(text, [
      'open chat',
      'open assistant',
      'ai chat',
      'chat kholo',
      'ai kholo',
      'चैट खोलो',
    ])
  ) {
    return {
      type: 'navigate',
      tab: 'assistant',
      label: 'Opened AI Chat',
      spokenConfirm: 'Saathi AI Chat khol diya hai. Boliye, main madad karne ke liye taiyaar hoon.',
    };
  }

  if (
    includesAny(text, [
      'open home',
      'go home',
      'open overview',
      'home dikhao',
      'overview kholo',
      'होम खोलो',
    ])
  ) {
    return {
      type: 'navigate',
      tab: 'overview',
      label: 'Opened Home Overview',
      spokenConfirm: 'Home Overview khol diya hai.',
    };
  }

  return null;
}
