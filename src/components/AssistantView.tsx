import { useEffect, useRef, useState } from 'react';
import {
  Brain,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Hand,
  MapPin,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  UserCheck,
  Volume2,
  VolumeX,
  Loader2,
  ArrowRight,
  Zap,
} from 'lucide-react';
import type {
  AppTab,
  ChatActionTrigger,
  ChatMessage,
  FamilyMember,
  ManagedDevice,
  MemoryCategory,
  MemoryItem,
  OwnerProfile,
  TimetableChangeSummary,
  TimetableItem,
  TimetableUpdateAction,
} from '../types';
import { SUPPORTED_LANGUAGES } from '../types';
import { formatTimeShort, generateId } from '../utils/crypto';
import { isDoneToday, isScheduledToday } from '../utils/timetable';
import { VOICE_COMMAND_CATALOG, matchQuickCommand } from '../utils/voiceCommands';
import { speakWithFallback, stopAllSpeech } from '../utils/tts';

interface AssistantViewProps {
  ownerProfile: OwnerProfile;
  timetable: TimetableItem[];
  messages: ChatMessage[];
  memories: MemoryItem[];
  devices: ManagedDevice[];
  familyMembers: FamilyMember[];
  preferredLanguage: string;
  voiceOutputEnabled: boolean;
  ttsVoice: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  onChangeLanguage: (lang: string) => void;
  onToggleVoiceOutput: () => void;
  onAddMessage: (msg: ChatMessage) => void;
  onAddMemories: (items: MemoryItem[]) => void;
  onUpdateOwnerName: (name: string) => void;
  onApplyTimetableUpdates: (updates: TimetableUpdateAction[]) => TimetableChangeSummary[];
  onClearChat: () => void;
  onNavigate: (tab: AppTab) => void;
  handsFreeEnabled: boolean;
  handsFreeSupported: boolean;
  onToggleHandsFree: () => void;
  onRunQuickCommand: (phrase: string) => void;
  onSpeakingChange: (speaking: boolean) => void;
  airGestureEnabled: boolean;
  onToggleAirGesture: () => void;
}

const STARTER_PROMPTS = [
  'Aaj ka mera timetable aur next task batao',
  'Subah 7 baje morning walk add kar do',
  'Meri car ki chabi kitchen ke drawer me rakhi hai, yaad rakhna',
  'Mera mobile chori ho gaya hai, main kya karu?',
  'I am feeling stressed about work today, can you help me calm down?',
];

export function AssistantView({
  ownerProfile,
  timetable,
  messages,
  memories,
  devices,
  familyMembers,
  preferredLanguage,
  voiceOutputEnabled,
  ttsVoice,
  onChangeLanguage,
  onToggleVoiceOutput,
  onAddMessage,
  onAddMemories,
  onUpdateOwnerName,
  onApplyTimetableUpdates,
  onClearChat,
  onNavigate,
  handsFreeEnabled,
  handsFreeSupported,
  onToggleHandsFree,
  onRunQuickCommand,
  onSpeakingChange,
  airGestureEnabled,
  onToggleAirGesture,
}: AssistantViewProps) {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isLoadingAudioId, setIsLoadingAudioId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [showCommandsGuide, setShowCommandsGuide] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    return () => {
      stopPlayback();
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  function stopPlayback() {
    stopAllSpeech();
    setSpeakingMessageId(null);
    setIsLoadingAudioId(null);
    onSpeakingChange(false);
  }

  async function speakText(messageId: string, text: string, language?: string) {
    if (speakingMessageId === messageId) {
      stopPlayback();
      return;
    }

    stopPlayback();
    setIsLoadingAudioId(messageId);
    setErrorMsg(null);
    onSpeakingChange(true);

    await speakWithFallback({
      text,
      language: language || (preferredLanguage === 'auto' ? 'hi-IN' : preferredLanguage),
      voice: ttsVoice,
      onStart: () => {
        setIsLoadingAudioId(null);
        setSpeakingMessageId(messageId);
      },
      onEnd: () => {
        setIsLoadingAudioId(null);
        setSpeakingMessageId(null);
        onSpeakingChange(false);
      },
      onError: (msg) => {
        setErrorMsg(msg);
      },
    });
  }

  async function startVoiceRecording() {
    if (isRecording) {
      stopVoiceRecording();
      return;
    }
    setErrorMsg(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Microphone access is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recordedChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setRecordingSeconds(0);
        setIsRecording(false);

        const blob = new Blob(recordedChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) return;

        setIsTranscribing(true);
        try {
          const base64 = await blobToBase64(blob);
          const res = await fetch('/api/ai/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
              preferredLanguage,
            }),
          });
          const data = (await res.json()) as { text?: string; error?: string };
          if (!res.ok) {
            throw new Error(data.error || 'Could not transcribe voice note.');
          }
          const transcript = data.text?.trim();
          if (transcript) {
            setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
          }
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'Voice transcription failed.');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg('Please allow microphone permission to speak with Saathi AI.');
    }
  }

  function stopVoiceRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }

  function blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = String(reader.result || '');
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
      reader.readAsDataURL(blob);
    });
  }

  async function handleSend(customText?: string) {
    const text = (customText ?? input).trim();
    if (!text || isLoading) return;

    setErrorMsg(null);
    setInput('');

    // Check if the user typed an instant launcher / quick command
    const quick = matchQuickCommand(text, familyMembers);
    if (quick) {
      onRunQuickCommand(text);
      return;
    }

    const userMsg: ChatMessage = {
      id: generateId('msg-u'),
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };
    onAddMessage(userMsg);
    setIsLoading(true);

    try {
      const historyPayload = messages.slice(-8).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          preferredLanguage,
          localTime: new Date().toLocaleString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
          history: historyPayload,
          timetable: timetable.map((t) => ({
            id: t.id,
            time: t.time,
            title: t.title,
            note: t.note,
            days: t.days,
            scheduledToday: isScheduledToday(t),
            completedToday: isDoneToday(t),
          })),
          memories: memories.map((m) => ({
            id: m.id,
            itemName: m.itemName,
            location: m.location,
            category: m.category,
            note: m.note,
            updatedAt: m.updatedAt,
          })),
          devices: devices.map((d) => ({
            id: d.id,
            name: d.name,
            type: d.type,
            ownerName: d.ownerName,
            status: d.status,
            lastLocationLabel: d.lastLocationLabel,
            latitude: d.latitude,
            longitude: d.longitude,
            lastSeenAt: d.lastSeenAt,
          })),
          familyMembers: familyMembers.map((f) => ({
            id: f.id,
            name: f.name,
            role: f.role,
          })),
          ownerProfile: {
            name: ownerProfile.name,
            homeCity: ownerProfile.homeCity,
          },
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        detectedLanguage?: string;
        detectedLanguageName?: string;
        newMemories?: Array<{ itemName: string; location: string; category: string; note?: string }>;
        recalledMemoryIds?: string[];
        updatedOwnerName?: string;
        timetableUpdates?: TimetableUpdateAction[];
        actionTrigger?: ChatActionTrigger;
        actionLabel?: string;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Could not reach Saathi AI right now.');
      }

      const validCategories: MemoryCategory[] = [
        'Device',
        'Keys & Wallet',
        'Documents',
        'Home Items',
        'Health & Care',
        'Personal Note',
      ];

      const newlySaved: MemoryItem[] = (data.newMemories || [])
        .filter((nm) => nm && nm.itemName && nm.location)
        .map((nm) => ({
          id: generateId('mem'),
          itemName: nm.itemName.trim(),
          location: nm.location.trim(),
          category: validCategories.includes(nm.category as MemoryCategory)
            ? (nm.category as MemoryCategory)
            : 'Personal Note',
          note: nm.note?.trim() || undefined,
          source: 'ai' as const,
          updatedAt: new Date().toISOString(),
        }));

      if (newlySaved.length > 0) {
        onAddMemories(newlySaved);
      }

      const cleanedNewName = data.updatedOwnerName?.trim();
      if (cleanedNewName && cleanedNewName.toLowerCase() !== ownerProfile.name.toLowerCase()) {
        onUpdateOwnerName(cleanedNewName);
      }

      const timetableChanges =
        Array.isArray(data.timetableUpdates) && data.timetableUpdates.length > 0
          ? onApplyTimetableUpdates(data.timetableUpdates)
          : [];

      const recalledIds = new Set(data.recalledMemoryIds || []);
      const recalledMemories = memories.filter((m) => recalledIds.has(m.id));

      const assistantMsg: ChatMessage = {
        id: generateId('msg-a'),
        role: 'assistant',
        text: data.reply,
        language: data.detectedLanguage || 'en-US',
        languageName: data.detectedLanguageName || 'Auto',
        timestamp: new Date().toISOString(),
        savedMemories: newlySaved.length > 0 ? newlySaved : undefined,
        recalledMemories: recalledMemories.length > 0 ? recalledMemories : undefined,
        updatedOwnerName: cleanedNewName || undefined,
        timetableChanges: timetableChanges.length > 0 ? timetableChanges : undefined,
        actionTrigger: data.actionTrigger || 'none',
        actionLabel: data.actionLabel,
      };

      onAddMessage(assistantMsg);

      if (voiceOutputEnabled) {
        void speakText(assistantMsg.id, assistantMsg.text, assistantMsg.language);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to get an answer from Saathi AI. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleActionButton(trigger: ChatActionTrigger) {
    if (trigger === 'locate_device') onNavigate('locate');
    else if (trigger === 'open_memory') onNavigate('memory');
    else if (trigger === 'open_family') onNavigate('profile');
  }

  function getActionIcon(trigger: ChatActionTrigger) {
    switch (trigger) {
      case 'locate_device':
        return <MapPin className="w-4 h-4" />;
      case 'open_memory':
        return <Brain className="w-4 h-4" />;
      case 'open_family':
        return <ShieldAlert className="w-4 h-4" />;
      default:
        return <ArrowRight className="w-4 h-4" />;
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-11rem)] lg:h-[calc(100vh-8rem)] min-h-[540px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
      {/* Workspace Toolbar */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-50">
            {ownerProfile.name ? `Saathi AI for ${ownerProfile.name}` : 'Multilingual AI Assistant'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Knows your name &amp; daily timetable · Update schedule or memories right in chat
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleHandsFree}
            disabled={!handsFreeSupported && !handsFreeEnabled}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
              handsFreeEnabled
                ? 'border-emerald-600 bg-emerald-700 text-white hover:bg-emerald-800'
                : 'border-blue-600 bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-700'
            }`}
          >
            {handsFreeEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span>
              {handsFreeEnabled
                ? 'Hands-Free Mode (ON)'
                : 'Hands-Free Mode (Always Listening)'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleAirGesture}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              airGestureEnabled
                ? 'border-blue-600 bg-blue-700 text-white hover:bg-blue-800'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Hand className="w-4 h-4" />
            <span>{airGestureEnabled ? 'Air Gesture (ON)' : 'Air Gesture'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCommandsGuide((prev) => !prev)}
            className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Voice Commands</span>
            {showCommandsGuide ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <label className="sr-only" htmlFor="saathi-lang-select">
            Preferred response language
          </label>
          <select
            id="saathi-lang-select"
            value={preferredLanguage}
            onChange={(e) => onChangeLanguage(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 cursor-pointer"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label} ({lang.nativeLabel})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onToggleVoiceOutput}
            title={voiceOutputEnabled ? 'Auto-speak answers enabled' : 'Auto-speak answers muted'}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              voiceOutputEnabled
                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-700'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {voiceOutputEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{voiceOutputEnabled ? 'Auto-speak On' : 'Auto-speak Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopPlayback();
              onClearChat();
            }}
            title="Clear conversation"
            className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Collapsible Voice App Launcher & Quick Actions Guide */}
      {showCommandsGuide && (
        <div className="px-4 sm:px-6 py-4 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 shrink-0 max-h-60 overflow-y-auto">
          <div className="flex items-center justify-between gap-2 mb-3">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Say &ldquo;Saathi&rdquo; or &ldquo;Hey Saathi&rdquo; with any command below, or tap Run to test it now:
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {VOICE_COMMAND_CATALOG.map((cmd) => (
              <div
                key={cmd.label}
                className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {cmd.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {cmd.examples}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRunQuickCommand(cmd.testPhrase)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer shrink-0"
                >
                  Run
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Chat Stream */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3.5 text-sm sm:text-[15px] leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.text}</p>

              {/* Auto-saved memories notice */}
              {msg.savedMemories && msg.savedMemories.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5" />
                    Saved to Memory Vault
                  </p>
                  {msg.savedMemories.map((sm) => (
                    <p key={sm.id} className="text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">{sm.itemName}</span> — {sm.location}
                    </p>
                  ))}
                </div>
              )}

              {/* Auto-updated user name notice */}
              {msg.updatedOwnerName && (
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                  <p className="text-xs font-medium text-blue-700 dark:text-blue-400 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5" />
                    Profile name updated to {msg.updatedOwnerName}
                  </p>
                </div>
              )}

              {/* Auto-updated timetable notice */}
              {msg.timetableChanges && msg.timetableChanges.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 space-y-1">
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5" />
                    Timetable updated
                  </p>
                  {msg.timetableChanges.map((change, idx) => (
                    <p key={idx} className="text-xs text-slate-700 dark:text-slate-300">
                      {change.summary}
                    </p>
                  ))}
                </div>
              )}

              {/* Recalled memories notice */}
              {msg.recalledMemories && msg.recalledMemories.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
                  <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
                    From your Memory Vault
                  </p>
                  {msg.recalledMemories.map((rm) => (
                    <p key={rm.id} className="text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">{rm.itemName}</span> — {rm.location}
                    </p>
                  ))}
                </div>
              )}

              {/* Action trigger button */}
              {msg.role === 'assistant' && msg.actionTrigger && msg.actionTrigger !== 'none' && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => handleActionButton(msg.actionTrigger!)}
                    className="inline-flex items-center gap-2 min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer bg-blue-700 hover:bg-blue-800 text-white"
                  >
                    {getActionIcon(msg.actionTrigger)}
                    <span>
                      {msg.actionLabel ||
                        (msg.actionTrigger === 'locate_device'
                          ? 'Open Device Locator'
                          : msg.actionTrigger === 'open_memory'
                          ? 'View Memory Vault'
                          : 'Open My Profile')}
                    </span>
                  </button>
                </div>
              )}
            </div>

            <div className="mt-1.5 px-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{msg.role === 'user' ? 'You' : 'Saathi'}</span>
              {msg.languageName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{msg.languageName}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{formatTimeShort(msg.timestamp)}</span>
              {msg.role === 'assistant' && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => speakText(msg.id, msg.text, msg.language)}
                    className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {isLoadingAudioId === msg.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : speakingMessageId === msg.id ? (
                      <Square className="w-3 h-3 fill-current" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isLoadingAudioId === msg.id
                        ? 'Preparing...'
                        : speakingMessageId === msg.id
                        ? 'Stop'
                        : 'Listen'}
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex items-start">
            <div className="bg-slate-100 dark:bg-slate-800 rounded-2xl px-4 py-3 text-sm text-slate-600 dark:text-slate-300 inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-700 dark:text-blue-400" />
              <span>Saathi is thinking...</span>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Starter Prompt Bar */}
      <div className="px-4 sm:px-6 pt-2 pb-1 border-t border-slate-100 dark:border-slate-800 overflow-x-auto flex items-center gap-2 shrink-0">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => void handleSend(prompt)}
            disabled={isLoading}
            className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="p-4 sm:px-6 sm:py-4 flex items-end gap-2.5 shrink-0"
      >
        <button
          type="button"
          onClick={startVoiceRecording}
          disabled={isTranscribing || isLoading}
          title={isRecording ? 'Stop recording' : 'Speak in any language'}
          className={`min-h-[46px] min-w-[46px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium transition-colors cursor-pointer shrink-0 ${
            isRecording
              ? 'bg-red-700 hover:bg-red-800 text-white'
              : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
          }`}
        >
          {isTranscribing ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : isRecording ? (
            <>
              <Square className="w-4 h-4 fill-current" />
              <span className="tabular-nums">{recordingSeconds}s</span>
            </>
          ) : (
            <Mic className="w-5 h-5" />
          )}
        </button>

        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          rows={1}
          placeholder={
            isRecording
              ? 'Listening... click stop when finished speaking'
              : isTranscribing
              ? 'Converting your voice to text...'
              : 'Type or speak in any language — ask anything or tell me where you kept an item...'
          }
          className="flex-1 min-h-[46px] max-h-32 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
        />

        <button
          type="submit"
          disabled={!input.trim() || isLoading}
          aria-label="Send message"
          className="min-h-[46px] min-w-[46px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
