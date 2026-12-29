import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '15mb' }));

// Shared Gemini clients (server-side only; API key injected automatically)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

interface ChatMemoryInput {
  id: string;
  itemName: string;
  location: string;
  category: string;
  note?: string;
  updatedAt: string;
}

interface ChatDeviceInput {
  id: string;
  name: string;
  type: string;
  ownerName: string;
  status: string;
  lastLocationLabel?: string;
  latitude?: number | null;
  longitude?: number | null;
  lastSeenAt?: string;
}

interface ChatFamilyInput {
  id: string;
  name: string;
  role: string;
}

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface ChatTimetableInput {
  id: string;
  time: string;
  title: string;
  note?: string;
  days: 'daily' | 'weekdays' | 'weekends';
  scheduledToday: boolean;
  completedToday: boolean;
}

interface ChatTimetableUpdate {
  action: 'add' | 'update' | 'remove' | 'toggle_done';
  id?: string;
  time?: string;
  title?: string;
  note?: string;
  days?: 'daily' | 'weekdays' | 'weekends';
  completed?: boolean;
}

function getApiErrorStatus(err: unknown): number {
  if (err && typeof err === 'object') {
    const anyErr = err as { status?: number; code?: number };
    if (typeof anyErr.status === 'number' && anyErr.status >= 400 && anyErr.status < 600) {
      return anyErr.status;
    }
    if (typeof anyErr.code === 'number' && anyErr.code >= 400 && anyErr.code < 600) {
      return anyErr.code;
    }
  }
  return 500;
}

function getApiErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return 'Unexpected server error while contacting the AI service.';
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/ai/chat', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'AI service key is not configured. Please check your Settings > Secrets panel.',
      });
      return;
    }

    const {
      message,
      preferredLanguage = 'auto',
      history = [],
      memories = [],
      devices = [],
      familyMembers = [],
      ownerProfile = null,
      timetable = [],
      localTime = '',
    } = req.body as {
      message?: string;
      preferredLanguage?: string;
      history?: ChatHistoryItem[];
      memories?: ChatMemoryInput[];
      devices?: ChatDeviceInput[];
      familyMembers?: ChatFamilyInput[];
      ownerProfile?: { name?: string; homeCity?: string } | null;
      timetable?: ChatTimetableInput[];
      localTime?: string;
    };

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }

    const trimmedMsg = message.trim().slice(0, 4000);

    const memoryContext =
      memories.length > 0
        ? memories
            .slice(0, 60)
            .map(
              (m) =>
                `- [id=${m.id}] Item: "${m.itemName}" | Location: "${m.location}" | Category: ${m.category}${m.note ? ` | Note: "${m.note}"` : ''} (Updated: ${m.updatedAt})`,
            )
            .join('\n')
        : '(No items saved in the Memory Vault yet.)';

    const deviceContext =
      devices.length > 0
        ? devices
            .slice(0, 20)
            .map(
              (d) =>
                `- Device: "${d.name}" (${d.type}) | Owner: ${d.ownerName} | Status: ${d.status} | Location: ${d.lastLocationLabel || 'Unknown'}${
                  typeof d.latitude === 'number' && typeof d.longitude === 'number'
                    ? ` (${d.latitude.toFixed(4)}, ${d.longitude.toFixed(4)})`
                    : ''
                } | Last seen: ${d.lastSeenAt || 'Not recorded'}`,
            )
            .join('\n')
        : '(No devices registered yet.)';

    const familyContext =
      familyMembers.length > 0
        ? familyMembers.map((f) => `- ${f.name} (${f.role})`).join('\n')
        : '(No trusted family members added yet.)';

    const historyContext =
      history.length > 0
        ? history
            .slice(-8)
            .map((h) => `${h.role === 'user' ? 'User' : 'Saathi'}: ${h.text}`)
            .join('\n')
        : '(Start of conversation.)';

    const languageDirective =
      preferredLanguage && preferredLanguage !== 'auto'
        ? `The user selected preferred language code "${preferredLanguage}". Reply naturally and clearly in that language.`
        : `Automatically detect the exact language and script the user wrote in (for example: Hinglish in Latin script, Hindi in Devanagari, English, Bengali, Tamil, Telugu, Marathi, Gujarati, Punjabi, Urdu, Arabic, Spanish, French, etc.) and reply in that SAME language and script.`;

    const timetableContext =
      timetable.length > 0
        ? timetable
            .slice(0, 60)
            .map(
              (t) =>
                `- [id=${t.id}] Time: ${t.time} | Task: "${t.title}" | Repeat: ${t.days} | Scheduled today: ${t.scheduledToday ? 'yes' : 'no'} | Done today: ${t.completedToday ? 'yes' : 'no'}${t.note ? ` | Note: "${t.note}"` : ''}`,
            )
            .join('\n')
        : '(No timetable tasks saved yet.)';

    const ownerContext =
      ownerProfile?.name
        ? `User's saved name: "${ownerProfile.name}"${ownerProfile.homeCity ? ` (City: ${ownerProfile.homeCity})` : ''}`
        : 'User profile name not set yet.';

    const timeContext = localTime || new Date().toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' });

    const systemInstruction = `You are Saathi, a warm, deeply empathetic, and practical multilingual AI companion.
Your goals:
1. ALWAYS greet and address the user warmly by their saved name (${ownerProfile?.name ? `"${ownerProfile.name}"` : 'if known'}). If the user changes their name during this message, address them by the NEW name immediately!
2. Understand people's everyday problems (personal stress, tech help, health basics, family issues, finances, lost items, studies, travel, etc.) and respond with calm, clear, helpful, actionable advice.
3. ${languageDirective}
4. PERSONAL NAME & DAILY TIMETABLE:
   - You know the user's exact CURRENT LOCAL TIME and saved DAILY TIMETABLE below.
   - Whenever appropriate — especially on greetings, when the user asks about their schedule/timetable/tasks/reminders ("aaj ka timetable", "what's next", "mera schedule", "reminders"), or when a task is coming up soon / pending today — warmly remind them of their relevant timetable tasks with their times!
   - If the user asks to change or set their own name (e.g., "mera naam Priya rakho", "call me Aman", "update my name to Kavita"), set "updatedOwnerName" to the exact new name (cleanly capitalized, no quotes). Otherwise leave "updatedOwnerName" empty/omitted.
   - If the user asks to add, edit, reschedule, delete, or mark done/undone ANY timetable task (e.g., "subah 7 baje yoga add karo", "move my study task to 6 PM", "mark gym done", "delete 9 AM meeting"), include each operation inside "timetableUpdates" using the exact existing task "id" for update/remove/toggle_done, and 24-hour "HH:MM" format for "time".
   - Do NOT invent fake timetable tasks that the user didn't save or request.
5. MEMORY VAULT:
   - Whenever the user tells you where they kept ANY item (phone, keys, wallet, glasses, documents, charger, medicine, remote, bag, etc.) OR asks you to remember an important fact/note (other than recurring timetable tasks), extract it into "newMemories" so the app saves it automatically!
   - Do NOT create duplicate memories for questions (only when the user states/updates where something is or asks you to remember something).
   - Whenever the user asks where something is ("kaha hai", "where is", "yaad hai", "find my"), check the SAVED MEMORIES below, answer accurately, and include the matching IDs in "recalledMemoryIds".
6. DEVICE LOCATION & PROFILE:
   - If the user asks about finding their mobile/laptop/tablet/TV location, refer accurately to the REGISTERED DEVICES list below and set actionTrigger to "locate_device".
   - If they want to browse/manage their saved items, set actionTrigger to "open_memory".
   - If they want to open their profile settings, PIN settings, full timetable editor, or family contacts, set actionTrigger to "open_family".
   - Otherwise set actionTrigger to "none".
7. Keep responses natural, warm, concise (2-5 short sentences or crisp bullets), and easy to listen to when read aloud by text-to-speech. Never output raw JSON inside "reply". Never invent fake GPS coordinates.`;

    const composedPrompt = `CURRENT LOCAL TIME:\n${timeContext}\n\nOWNER PROFILE:\n${ownerContext}\n\nSAVED DAILY TIMETABLE:\n${timetableContext}\n\nSAVED MEMORIES:\n${memoryContext}\n\nREGISTERED DEVICES:\n${deviceContext}\n\nSAVED FAMILY CONTACTS:\n${familyContext}\n\nRECENT CONVERSATION:\n${historyContext}\n\nCURRENT USER MESSAGE:\n${trimmedMsg}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      system_instruction: systemInstruction,
      input: composedPrompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: {
              type: 'string',
              description: 'Helpful, empathetic answer written in the exact target language.',
            },
            detectedLanguage: {
              type: 'string',
              description: 'BCP-47 language tag of the reply (e.g. hi-IN, en-US, bn-IN, ta-IN, es-ES).',
            },
            detectedLanguageName: {
              type: 'string',
              description: 'Human-readable name of the language (e.g. Hinglish, Hindi, English, Bengali).',
            },
            newMemories: {
              type: 'array',
              description: 'Any new item locations or personal facts the user explicitly shared to remember.',
              items: {
                type: 'object',
                properties: {
                  itemName: { type: 'string' },
                  location: { type: 'string' },
                  category: {
                    type: 'string',
                    description: 'One of: Device, Keys & Wallet, Documents, Home Items, Health & Care, Personal Note',
                  },
                  note: { type: 'string' },
                },
                required: ['itemName', 'location', 'category'],
              },
            },
            recalledMemoryIds: {
              type: 'array',
              description: 'IDs of saved memories referenced in the answer.',
              items: { type: 'string' },
            },
            updatedOwnerName: {
              type: 'string',
              description: 'New name ONLY if the user explicitly asked to set or change their own name.',
            },
            timetableUpdates: {
              type: 'array',
              description: 'Timetable changes requested by the user (add, update, remove, or toggle_done).',
              items: {
                type: 'object',
                properties: {
                  action: {
                    type: 'string',
                    description: 'One of: add, update, remove, toggle_done',
                  },
                  id: {
                    type: 'string',
                    description: 'Exact existing task id for update, remove, or toggle_done.',
                  },
                  time: {
                    type: 'string',
                    description: '24-hour time HH:MM (e.g. 07:00, 18:30).',
                  },
                  title: { type: 'string' },
                  note: { type: 'string' },
                  days: {
                    type: 'string',
                    description: 'One of: daily, weekdays, weekends',
                  },
                  completed: { type: 'boolean' },
                },
                required: ['action'],
              },
            },
            actionTrigger: {
              type: 'string',
              description: 'One of: none, locate_device, open_memory, open_family',
            },
            actionLabel: {
              type: 'string',
              description: 'Short button label in the same language as reply if actionTrigger is not none.',
            },
          },
          required: ['reply', 'detectedLanguage', 'detectedLanguageName', 'newMemories', 'recalledMemoryIds', 'timetableUpdates', 'actionTrigger'],
        },
      },
    });

    const rawText = interaction.output_text?.trim() || '';
    if (!rawText) {
      res.status(502).json({ error: 'The AI returned an empty response. Please try again.' });
      return;
    }

    let parsed: {
      reply: string;
      detectedLanguage: string;
      detectedLanguageName: string;
      newMemories: Array<{ itemName: string; location: string; category: string; note?: string }>;
      recalledMemoryIds: string[];
      updatedOwnerName?: string;
      timetableUpdates?: ChatTimetableUpdate[];
      actionTrigger: 'none' | 'locate_device' | 'open_memory' | 'open_family';
      actionLabel?: string;
    };

    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = {
        reply: rawText,
        detectedLanguage: preferredLanguage === 'auto' ? 'en-US' : preferredLanguage,
        detectedLanguageName: preferredLanguage === 'auto' ? 'Auto' : preferredLanguage,
        newMemories: [],
        recalledMemoryIds: [],
        timetableUpdates: [],
        actionTrigger: 'none',
      };
    }

    res.json(parsed);
  } catch (err) {
    console.error('Error in /api/ai/chat:', err);
    const status = getApiErrorStatus(err);
    const message = getApiErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ai/tts', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'AI service key is not configured.' });
      return;
    }

    const { text, language = 'en-US', voice = 'Kore' } = req.body as {
      text?: string;
      language?: string;
      voice?: string;
    };

    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }

    const safeText = text.trim().slice(0, 1200);
    const allowedVoices = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
    const selectedVoice = allowedVoices.includes(voice) ? voice : 'Kore';

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: safeText,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Warm, clear, reassuring family companion speaking naturally at a comfortable pace',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language,
            voice: selectedVoice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'Speech audio could not be generated.' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (err) {
    console.error('Error in /api/ai/tts:', err);
    res.status(getApiErrorStatus(err)).json({ error: getApiErrorMessage(err) });
  }
});

app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: 'AI service key is not configured.' });
      return;
    }

    const { audioBase64, mimeType = 'audio/webm', preferredLanguage = 'auto' } = req.body as {
      audioBase64?: string;
      mimeType?: string;
      preferredLanguage?: string;
    };

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Audio data is required for transcription.' });
      return;
    }

    const langHint =
      preferredLanguage && preferredLanguage !== 'auto'
        ? ` The speaker is likely speaking language code "${preferredLanguage}".`
        : '';

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: `Transcribe the spoken audio accurately in its original spoken language.${langHint} Output only the transcription text.`,
        },
      ],
      store: false,
    });

    res.json({ text: (interaction.output_text || '').trim() });
  } catch (err) {
    console.error('Error in /api/ai/transcribe:', err);
    res.status(getApiErrorStatus(err)).json({ error: getApiErrorMessage(err) });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Saathi Guard server listening on http://localhost:${PORT}`);
  });
}


if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;
