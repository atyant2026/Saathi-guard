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
    examples: '"Saathi open YouTube" · "YouTube on" · "YouTube kholo"',
    testPhrase: 'youtube on',
  },
  {
    category: 'Smart Launcher',
    label: 'Open WhatsApp',
    examples: '"Saathi open WhatsApp" · "WhatsApp on" · "WhatsApp kholo"',
    testPhrase: 'whatsapp on',
  },
  {
    category: 'Smart Launcher',
    label: 'Open Instagram',
    examples: '"Saathi open Instagram" · "Instagram on" · "Instagram kholo"',
    testPhrase: 'instagram on',
  },
  {
    category: 'Smart Launcher',
    label: 'Open Facebook',
    examples: '"Saathi open Facebook" · "Facebook on" · "Facebook kholo"',
    testPhrase: 'facebook on',
  },
  {
    category: 'Smart Launcher',
    label: 'Open Telegram',
    examples: '"Saathi open Telegram" · "Telegram on" · "Telegram kholo"',
    testPhrase: 'telegram on',
  },
  {
    category: 'Smart Launcher',
    label: 'Open Google Maps',
    examples: '"Saathi open Maps" · "Maps on" · "Maps kholo"',
    testPhrase: 'maps on',
  },
  {
    category: 'Smart Launcher',
    label: 'Open Gmail',
    examples: '"Saathi open Gmail" · "Gmail on" · "Email kholo"',
    testPhrase: 'gmail on',
  },
  {
    category: 'Smart Launcher',
    label: 'Open Spotify',
    examples: '"Saathi open Spotify" · "Spotify on" · "Gaana chalu karo"',
    testPhrase: 'spotify on',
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
    testPhrase: 'search google for weather',
  },
];

// पॉपुलर ऐप्स की लिस्ट और उनके URL
const APP_SHORTCUTS: { keywords: string[]; name: string; url: string; confirm: string }[] = [
  {
    keywords: ['youtube', 'यूट्यूब'],
    name: 'YouTube',
    url: 'https://youtube.com',
    confirm: 'Opening YouTube',
  },
  {
    keywords: ['whatsapp', 'व्हाट्सएप', 'whatapp'],
    name: 'WhatsApp',
    url: 'https://wa.me',
    confirm: 'Opening WhatsApp',
  },
  {
    keywords: ['instagram', 'insta', 'इंस्टाग्राम'],
    name: 'Instagram',
    url: 'https://instagram.com',
    confirm: 'Opening Instagram',
  },
  {
    keywords: ['facebook', 'fb', 'फेसबुक'],
    name: 'Facebook',
    url: 'https://facebook.com',
    confirm: 'Opening Facebook',
  },
  {
    keywords: ['telegram', 'टेलीग्राम'],
    name: 'Telegram',
    url: 'https://t.me',
    confirm: 'Opening Telegram',
  },
  {
    keywords: ['maps', 'map', 'google maps', 'मैप्स', 'रास्ता'],
    name: 'Google Maps',
    url: 'https://google.com',
    confirm: 'Opening Google Maps',
  },
  {
    keywords: ['gmail', 'email', 'mail', 'जीमेल'],
    name: 'Gmail',
    url: 'https://google.com',
    confirm: 'Opening Gmail',
  },
  {
    keywords: ['spotify', 'music', 'gaana', 'गाना', 'स्पॉटिफाई'],
    name: 'Spotify',
    url: 'https://spotify.com',
    confirm: 'Opening Spotify',
  },
  {
    keywords: ['twitter', 'x ', 'ट्विटर'],
    name: 'X (Twitter)',
    url: 'https://x.com',
    confirm: 'Opening X',
  },
  {
    keywords: ['amazon', 'अमेज़न'],
    name: 'Amazon',
    url: 'https://amazon.in',
    confirm: 'Opening Amazon',
  },
  {
    keywords: ['flipkart', 'फ्लिपकार्ट'],
    name: 'Flipkart',
    url: 'https://flipkart.com',
    confirm: 'Opening Flipkart',
  },
];

// आवाज़ को समझकर कमांड चलाने वाला मुख्य फंक्शन
export function parseQuickVoiceCommand(
  rawText: string,
  familyMembers: FamilyMember[] = []
): QuickCommandResult | null {
  const text = rawText.toLowerCase().trim();
  if (!text) return null;

  // 1. बोलना बंद करने के लिए
  if (
    text.includes('stop speaking') ||
    text.includes('shut up') ||
    text.includes('chup') ||
    text.includes('band karo')
  ) {
    return {
      type: 'stop_speaking',
      spokenConfirm: 'Okay, stopping.',
      label: 'Stop Speaking',
    };
  }

  // 2. कॉल करने के लिए (जैसे: "call mom", "wife ko call karo", "call 112")
  if (text.includes('call') || text.includes('कॉल') || text.includes('phone karo')) {
    const numberMatch = text.match(/\d{3,13}/);
    if (numberMatch) {
      return {
        type: 'external_app',
        label: `Call ${numberMatch[0]}`,
        link: {
          name: `Call ${numberMatch[0]}`,
          url: `tel:${numberMatch[0]}`,
          spokenConfirm: `Calling ${numberMatch[0]}`,
          isPhoneCall: true,
        },
      };
    }

    // Family members में नाम ढूँढना
    for (const member of familyMembers) {
      if (member.name && text.includes(member.name.toLowerCase()) && member.phone) {
        return {
          type: 'external_app',
          label: `Call ${member.name}`,
          link: {
            name: member.name,
            url: `tel:${member.phone}`,
            spokenConfirm: `Calling ${member.name}`,
            isPhoneCall: true,
            contactLabel: member.name,
          },
        };
      }
    }
  }

  // 3. Google Search के लिए (जैसे: "search weather", "google par search karo...")
  if (text.includes('search') || text.includes('सर्च') || text.includes('dhundo')) {
    const query = text
      .replace(/saathi|search|google|for|on|par|karo|dhundo|सर्च|करो/gi, '')
      .trim();
    if (query) {
      return {
        type: 'external_app',
        label: `Search: ${query}`,
        link: {
          name: 'Google Search',
          url: `https://google.com{encodeURIComponent(query)}`,
          spokenConfirm: `Searching Google for ${query}`,
        },
      };
    }
  }

  // 4. ऐप्स खोलने के लिए ("open", "on", "kholo", "chalu", "start" या सिर्फ ऐप का नाम)
  const triggerWords = ['open', 'on', 'kholo', 'khol', 'chalu', 'start', 'launch', 'खोलो', 'चालू'];
  const hasTrigger = triggerWords.some((word) => text.includes(word));

  for (const app of APP_SHORTCUTS) {
    const matchedKeyword = app.keywords.some((kw) => text.includes(kw));
    if (matchedKeyword && (hasTrigger || text.split(' ').length <= 3)) {
      return {
        type: 'external_app',
        label: `Open ${app.name}`,
        link: {
          name: app.name,
          url: app.url,
          spokenConfirm: app.confirm,
        },
      };
    }
  }

  return null;
}
