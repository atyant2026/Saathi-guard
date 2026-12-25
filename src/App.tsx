/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Brain,
  Hand,
  LayoutDashboard,
  MapPin,
  MessageSquareText,
  Moon,
  Sun,
  Tv,
  UserCheck,
} from 'lucide-react';
import type {
  AppState,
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
} from './types';
import { createDefaultState, loadStoredState, saveStoredState } from './utils/storage';
import { generateId } from './utils/crypto';
import {
  applyTimetableUpdates,
  buildPersonalizedGreeting,
  isDoneToday,
  isScheduledToday,
  sortTimetable,
  todayDateKey,
} from './utils/timetable';
import { launchSmartLink, matchQuickCommand, type ExternalLaunchLink } from './utils/voiceCommands';
import { speakWithFallback, stopAllSpeech } from './utils/tts';
import { useHandsFreeVoice } from './hooks/useHandsFreeVoice';
import { useAirGesture, type AirGestureDirection } from './hooks/useAirGesture';
import { OnboardingView } from './components/OnboardingView';
import { OverviewView } from './components/OverviewView';
import { AssistantView } from './components/AssistantView';
import { LocateView } from './components/LocateView';
import { ProfileSetupView } from './components/ProfileSetupView';
import { MemoryVaultView } from './components/MemoryVaultView';
import { HandsFreeBar } from './components/HandsFreeBar';
import { AirGestureOverlay } from './components/AirGestureOverlay';

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'assistant', label: 'AI Chat', icon: MessageSquareText },
  { id: 'locate', label: 'Locate', icon: MapPin },
  { id: 'profile', label: 'Profile', icon: UserCheck },
  { id: 'memory', label: 'Memory', icon: Brain },
];

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [showProfileSetup, setShowProfileSetup] = useState(false);

  // Global Hands-Free Continuous Voice Assistant state
  const [handsFreeEnabled, setHandsFreeEnabled] = useState(false);
  const [requireWakeWord, setRequireWakeWord] = useState(true);
  const [isVoiceProcessing, setIsVoiceProcessing] = useState(false);
  const [isVoiceSpeaking, setIsVoiceSpeaking] = useState(false);
  const [lastActionLabel, setLastActionLabel] = useState<string | null>(null);
  const [pendingLaunch, setPendingLaunch] = useState<ExternalLaunchLink | null>(null);
  const [airGestureEnabled, setAirGestureEnabled] = useState(false);

  const stateRef = useRef<AppState | null>(null);
  stateRef.current = state;

  useEffect(() => {
    const stored = loadStoredState();
    if (stored) {
      setState(stored);
      setSelectedDeviceId(stored.devices[0]?.id ?? null);
    } else {
      const initial = createDefaultState();
      setState(initial);
      setSelectedDeviceId(initial.devices[0]?.id ?? null);
      saveStoredState(initial);
    }
  }, []);

  useEffect(() => {
    if (!state) return;
    saveStoredState(state);
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (state.tvMode) {
      root.classList.add('tv-mode');
    } else {
      root.classList.remove('tv-mode');
    }
  }, [state]);

  const speakFeedback = useCallback((text: string, langOverride?: string) => {
    const current = stateRef.current;
    if (!text.trim() || !current) return;
    setIsVoiceSpeaking(true);
    void speakWithFallback({
      text,
      language:
        langOverride || (current.preferredLanguage === 'auto' ? 'hi-IN' : current.preferredLanguage),
      voice: current.ttsVoice,
      onEnd: () => setIsVoiceSpeaking(false),
      onError: () => setIsVoiceSpeaking(false),
    });
  }, []);

  const pinPrimaryGpsByVoice = useCallback(() => {
    const current = stateRef.current;
    if (!current || !navigator.geolocation) {
      speakFeedback('Is browser mein GPS location support uplabdh nahi hai.');
      return;
    }
    const target = current.devices.find((d) => d.type === 'mobile') ?? current.devices[0];
    if (!target) return;

    setSelectedDeviceId(target.id);
    setActiveTab('locate');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const label = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
        const now = new Date().toISOString();
        setState((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            devices: prev.devices.map((d) =>
              d.id === target.id
                ? {
                    ...d,
                    latitude,
                    longitude,
                    accuracy: Math.round(accuracy),
                    lastLocationLabel: label,
                    lastSeenAt: now,
                    locationHistory: [
                      {
                        id: generateId('loc'),
                        latitude,
                        longitude,
                        accuracy: Math.round(accuracy),
                        label,
                        timestamp: now,
                      },
                      ...d.locationHistory,
                    ].slice(0, 15),
                  }
                : d,
            ),
          };
        });
        setLastActionLabel(`GPS pinned for ${target.name}`);
        speakFeedback(`${target.name} ki live GPS location save ho gayi hai.`);
      },
      () => {
        setLastActionLabel('GPS permission denied');
        speakFeedback('Location permission nahi mili. Kripya browser settings mein location allow karein.');
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }, [speakFeedback]);

  const handleApplyTimetableUpdates = useCallback(
    (updates: TimetableUpdateAction[]): TimetableChangeSummary[] => {
      const current = stateRef.current;
      if (!current || !updates.length) return [];
      const { nextTimetable, changes } = applyTimetableUpdates(current.timetable, updates);
      if (changes.length > 0) {
        setState((prev) => (prev ? { ...prev, timetable: nextTimetable } : prev));
      }
      return changes;
    },
    [],
  );

  const handleUpdateOwnerName = useCallback((newName: string) => {
    const cleaned = newName.trim();
    if (!cleaned) return;
    setState((prev) =>
      prev
        ? {
            ...prev,
            ownerProfile: {
              ...prev.ownerProfile,
              name: cleaned,
              updatedAt: new Date().toISOString(),
            },
            devices: prev.devices.map((d) =>
              d.ownerId === 'owner' ? { ...d, ownerName: cleaned } : d,
            ),
          }
        : prev,
    );
  }, []);

  const handleVoiceCommand = useCallback(
    async (commandText: string) => {
      const current = stateRef.current;
      if (!current) return;

      const trimmed = commandText.trim();
      if (!trimmed) return;

      const quick = matchQuickCommand(trimmed, current.familyMembers);
      if (quick) {
        setLastActionLabel(quick.label);
        switch (quick.type) {
          case 'stop_speaking':
            stopAllSpeech();
            setIsVoiceSpeaking(false);
            return;
          case 'info_reply':
            speakFeedback(quick.spokenConfirm);
            return;
          case 'navigate':
            setActiveTab(quick.tab);
            speakFeedback(quick.spokenConfirm);
            return;
          case 'toggle_gesture':
            setAirGestureEnabled((prev) =>
              quick.enable !== undefined ? quick.enable : !prev,
            );
            speakFeedback(quick.spokenConfirm);
            return;
          case 'pin_gps':
            speakFeedback(quick.spokenConfirm);
            pinPrimaryGpsByVoice();
            return;
          case 'toggle_tv':
            setState((prev) =>
              prev
                ? { ...prev, tvMode: quick.enable !== undefined ? quick.enable : !prev.tvMode }
                : prev,
            );
            speakFeedback(quick.spokenConfirm);
            return;
          case 'toggle_theme':
            setState((prev) => (prev ? { ...prev, theme: quick.theme } : prev));
            speakFeedback(quick.spokenConfirm);
            return;
          case 'external_app':
            setPendingLaunch(quick.link);
            launchSmartLink(quick.link);
            speakFeedback(quick.link.spokenConfirm);
            return;
        }
      }

      setIsVoiceProcessing(true);
      setLastActionLabel(`Asking Saathi: "${trimmed.slice(0, 32)}"`);

      const userMsg: ChatMessage = {
        id: generateId('msg-u'),
        role: 'user',
        text: trimmed,
        timestamp: new Date().toISOString(),
      };
      setState((prev) =>
        prev ? { ...prev, messages: [...prev.messages, userMsg].slice(-100) } : prev,
      );

      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            preferredLanguage: current.preferredLanguage,
            localTime: new Date().toLocaleString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }),
            ownerProfile: {
              name: current.ownerProfile.name,
              homeCity: current.ownerProfile.homeCity,
            },
            timetable: current.timetable.map((t) => ({
              id: t.id,
              time: t.time,
              title: t.title,
              note: t.note,
              days: t.days,
              scheduledToday: isScheduledToday(t),
              completedToday: isDoneToday(t),
            })),
            history: current.messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
            memories: current.memories.map((m) => ({
              id: m.id,
              itemName: m.itemName,
              location: m.location,
              category: m.category,
              note: m.note,
              updatedAt: m.updatedAt,
            })),
            devices: current.devices.map((d) => ({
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
            familyMembers: current.familyMembers.map((f) => ({
              id: f.id,
              name: f.name,
              role: f.role,
            })),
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
          throw new Error(data.error || 'Could not reach Saathi AI.');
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

        const cleanedNewName = data.updatedOwnerName?.trim();
        const { nextTimetable, changes: timetableChanges } =
          Array.isArray(data.timetableUpdates) && data.timetableUpdates.length > 0
            ? applyTimetableUpdates(current.timetable, data.timetableUpdates)
            : { nextTimetable: current.timetable, changes: [] };

        const recalledIds = new Set(data.recalledMemoryIds || []);
        const recalledMemories = current.memories.filter((m) => recalledIds.has(m.id));

        const assistantMsg: ChatMessage = {
          id: generateId('msg-a'),
          role: 'assistant',
          text: data.reply,
          language: data.detectedLanguage || 'hi-IN',
          languageName: data.detectedLanguageName || 'Auto',
          timestamp: new Date().toISOString(),
          savedMemories: newlySaved.length > 0 ? newlySaved : undefined,
          recalledMemories: recalledMemories.length > 0 ? recalledMemories : undefined,
          updatedOwnerName:
            cleanedNewName && cleanedNewName.toLowerCase() !== current.ownerProfile.name.toLowerCase()
              ? cleanedNewName
              : undefined,
          timetableChanges: timetableChanges.length > 0 ? timetableChanges : undefined,
          actionTrigger: data.actionTrigger || 'none',
          actionLabel: data.actionLabel,
        };

        setState((prev) =>
          prev
            ? {
                ...prev,
                ownerProfile:
                  cleanedNewName && cleanedNewName.toLowerCase() !== prev.ownerProfile.name.toLowerCase()
                    ? { ...prev.ownerProfile, name: cleanedNewName, updatedAt: new Date().toISOString() }
                    : prev.ownerProfile,
                devices:
                  cleanedNewName && cleanedNewName.toLowerCase() !== prev.ownerProfile.name.toLowerCase()
                    ? prev.devices.map((d) =>
                        d.ownerId === 'owner' ? { ...d, ownerName: cleanedNewName } : d,
                      )
                    : prev.devices,
                timetable: timetableChanges.length > 0 ? nextTimetable : prev.timetable,
                memories: newlySaved.length > 0 ? [...newlySaved, ...prev.memories] : prev.memories,
                messages: [...prev.messages, assistantMsg].slice(-100),
              }
            : prev,
        );
        setLastActionLabel('Replied');
        setIsVoiceProcessing(false);
        speakFeedback(assistantMsg.text, assistantMsg.language);
      } catch (err) {
        setIsVoiceProcessing(false);
        setLastActionLabel('Voice request failed');
        speakFeedback(
          err instanceof Error
            ? 'Maaf kijiye, abhi AI se connect nahi ho paya.'
            : 'Maaf kijiye, dubara koshish karein.',
        );
      }
    },
    [pinPrimaryGpsByVoice, speakFeedback],
  );

  const handsFree = useHandsFreeVoice({
    enabled: handsFreeEnabled && Boolean(state) && !showProfileSetup,
    language: state?.preferredLanguage || 'auto',
    requireWakeWord,
    isBusy: isVoiceProcessing || isVoiceSpeaking,
    onCommand: (cmd) => {
      void handleVoiceCommand(cmd);
    },
    onFatalError: () => {
      setHandsFreeEnabled(false);
    },
  });

  const handleAirSwipe = useCallback((direction: AirGestureDirection) => {
    setActiveTab((curr) => {
      const idx = NAV_ITEMS.findIndex((item) => item.id === curr);
      const nextIdx =
        direction === 'right'
          ? (idx + 1) % NAV_ITEMS.length
          : (idx - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
      const nextTab = NAV_ITEMS[nextIdx];
      setLastActionLabel(`Air wave ${direction} → ${nextTab.label}`);
      return nextTab.id;
    });
  }, []);

  const airGesture = useAirGesture({
    enabled: airGestureEnabled && Boolean(state) && !showProfileSetup,
    onSwipe: handleAirSwipe,
    onFatalError: () => {
      setAirGestureEnabled(false);
    },
  });

  if (!state) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">Loading Saathi Guard...</p>
      </div>
    );
  }

  function updateState(updater: (prev: AppState) => AppState) {
    setState((prev) => (prev ? updater(prev) : prev));
  }

  function handleCompleteOnboarding(profile: OwnerProfile, timetable: TimetableItem[]) {
    updateState((prev) => ({
      ...prev,
      ownerProfile: {
        ...profile,
        onboardingComplete: true,
      },
      timetable,
      devices: prev.devices.map((d) =>
        d.ownerId === 'owner' ? { ...d, ownerName: profile.name || 'Atyant' } : d,
      ),
      messages: [
        {
          id: generateId('msg-welcome'),
          role: 'assistant',
          text: buildPersonalizedGreeting(profile.name, timetable),
          language: 'hi-IN',
          languageName: 'Hinglish',
          timestamp: new Date().toISOString(),
          actionTrigger: 'none',
        },
      ],
    }));
    setShowProfileSetup(false);
    setActiveTab('overview');
  }

  if (showProfileSetup) {
    return (
      <OnboardingView
        initialProfile={state.ownerProfile}
        initialTimetable={state.timetable}
        onComplete={handleCompleteOnboarding}
        onCancel={() => setShowProfileSetup(false)}
      />
    );
  }

  function handleSaveOwnerProfile(profile: OwnerProfile) {
    updateState((prev) => ({
      ...prev,
      ownerProfile: profile,
      devices: prev.devices.map((d) =>
        d.ownerId === 'owner' ? { ...d, ownerName: profile.name || 'You' } : d,
      ),
    }));
  }

  function handleAddTimetableItem(item: TimetableItem) {
    updateState((prev) => ({
      ...prev,
      timetable: sortTimetable([...prev.timetable, item]),
    }));
  }

  function handleUpdateTimetableItem(item: TimetableItem) {
    updateState((prev) => ({
      ...prev,
      timetable: sortTimetable(prev.timetable.map((t) => (t.id === item.id ? item : t))),
    }));
  }

  function handleDeleteTimetableItem(id: string) {
    updateState((prev) => ({
      ...prev,
      timetable: prev.timetable.filter((t) => t.id !== id),
    }));
  }

  function handleToggleTimetableDone(id: string) {
    const today = todayDateKey();
    updateState((prev) => ({
      ...prev,
      timetable: prev.timetable.map((t) =>
        t.id === id
          ? {
              ...t,
              completedDate: t.completedDate === today ? undefined : today,
              updatedAt: new Date().toISOString(),
            }
          : t,
      ),
    }));
  }

  function handleAddMessage(msg: ChatMessage) {
    updateState((prev) => ({
      ...prev,
      messages: [...prev.messages, msg].slice(-100),
    }));
  }

  function handleClearChat() {
    updateState((prev) => ({
      ...prev,
      messages: [
        {
          id: generateId('msg-welcome'),
          role: 'assistant',
          text: buildPersonalizedGreeting(prev.ownerProfile.name, prev.timetable),
          language: 'hi-IN',
          languageName: 'Hinglish',
          timestamp: new Date().toISOString(),
          actionTrigger: 'none',
        },
      ],
    }));
  }

  function handleAddMemories(items: MemoryItem[]) {
    updateState((prev) => ({
      ...prev,
      memories: [...items, ...prev.memories],
    }));
  }

  function handleAddMemory(item: MemoryItem) {
    updateState((prev) => ({
      ...prev,
      memories: [item, ...prev.memories],
    }));
  }

  function handleUpdateMemory(item: MemoryItem) {
    updateState((prev) => ({
      ...prev,
      memories: prev.memories.map((m) => (m.id === item.id ? item : m)),
    }));
  }

  function handleDeleteMemory(id: string) {
    updateState((prev) => ({
      ...prev,
      memories: prev.memories.filter((m) => m.id !== id),
    }));
  }

  function handleUpdateDevice(device: ManagedDevice) {
    updateState((prev) => ({
      ...prev,
      devices: prev.devices.map((d) => (d.id === device.id ? device : d)),
    }));
  }

  function handleAddDevice(device: ManagedDevice) {
    updateState((prev) => ({
      ...prev,
      devices: [...prev.devices, device],
    }));
  }

  function handleDeleteDevice(id: string) {
    updateState((prev) => {
      const next = prev.devices.filter((d) => d.id !== id);
      if (selectedDeviceId === id) {
        setSelectedDeviceId(next[0]?.id ?? null);
      }
      return { ...prev, devices: next };
    });
  }

  function handleAddMember(member: FamilyMember) {
    updateState((prev) => ({
      ...prev,
      familyMembers: [...prev.familyMembers, member],
    }));
  }

  function handleUpdateMember(member: FamilyMember) {
    updateState((prev) => ({
      ...prev,
      familyMembers: prev.familyMembers.map((f) => (f.id === member.id ? member : f)),
      devices: prev.devices.map((d) =>
        d.ownerId === member.id ? { ...d, ownerName: member.name } : d,
      ),
    }));
  }

  function handleDeleteMember(id: string) {
    updateState((prev) => ({
      ...prev,
      familyMembers: prev.familyMembers.filter((f) => f.id !== id),
      devices: prev.devices.map((d) =>
        d.ownerId === id
          ? { ...d, ownerId: 'owner', ownerName: prev.ownerProfile.name || 'You' }
          : d,
      ),
    }));
  }

  function handleLocateShortcut(deviceId: string) {
    setSelectedDeviceId(deviceId);
    setActiveTab('locate');
  }

  const profileButtonLabel = state.ownerProfile.name
    ? state.ownerProfile.name.trim().split(/\s+/)[0]
    : 'My Profile';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="font-display font-bold text-lg tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Saathi Guard
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
                    active
                      ? 'text-blue-700 dark:text-blue-400 border-blue-700 dark:border-blue-400'
                      : 'text-slate-600 dark:text-slate-300 border-transparent hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="inline-flex items-center gap-2 min-h-[38px] px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" />
              {profileButtonLabel}
            </button>
          </div>
        </div>
      </header>

      {/* Continuous Hands-Free Voice Status Bar */}
      <HandsFreeBar
        enabled={handsFreeEnabled}
        isListening={handsFree.isListening}
        isProcessing={isVoiceProcessing}
        isSpeaking={isVoiceSpeaking}
        awaitingFollowUp={handsFree.awaitingFollowUp}
        requireWakeWord={requireWakeWord}
        liveTranscript={handsFree.liveTranscript}
        lastActionLabel={lastActionLabel}
        errorMessage={handsFree.errorMessage}
        pendingLaunch={pendingLaunch}
        onToggleWakeWord={() => setRequireWakeWord((prev) => !prev)}
        onStopSpeaking={() => {
          stopAllSpeech();
          setIsVoiceSpeaking(false);
        }}
        onDisable={() => setHandsFreeEnabled(false)}
        onDismissLaunch={() => setPendingLaunch(null)}
        onClearError={handsFree.clearError}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-10">
        {activeTab === 'overview' && (
          <OverviewView
            ownerProfile={state.ownerProfile}
            timetable={state.timetable}
            devices={state.devices}
            familyMembers={state.familyMembers}
            memories={state.memories}
            onNavigate={setActiveTab}
            onOpenSetup={() => setShowProfileSetup(true)}
            onLocateDevice={handleLocateShortcut}
            onToggleTimetableDone={handleToggleTimetableDone}
            tvMode={state.tvMode}
            handsFreeEnabled={handsFreeEnabled}
            onToggleHandsFree={() => setHandsFreeEnabled((prev) => !prev)}
            airGestureEnabled={airGestureEnabled}
            onToggleAirGesture={() => setAirGestureEnabled((prev) => !prev)}
          />
        )}

        {activeTab === 'assistant' && (
          <AssistantView
            ownerProfile={state.ownerProfile}
            timetable={state.timetable}
            messages={state.messages}
            memories={state.memories}
            devices={state.devices}
            familyMembers={state.familyMembers}
            preferredLanguage={state.preferredLanguage}
            voiceOutputEnabled={state.voiceOutputEnabled}
            ttsVoice={state.ttsVoice}
            onChangeLanguage={(lang) =>
              updateState((prev) => ({ ...prev, preferredLanguage: lang }))
            }
            onToggleVoiceOutput={() =>
              updateState((prev) => ({ ...prev, voiceOutputEnabled: !prev.voiceOutputEnabled }))
            }
            onAddMessage={handleAddMessage}
            onAddMemories={handleAddMemories}
            onUpdateOwnerName={handleUpdateOwnerName}
            onApplyTimetableUpdates={handleApplyTimetableUpdates}
            onClearChat={handleClearChat}
            onNavigate={setActiveTab}
            handsFreeEnabled={handsFreeEnabled}
            handsFreeSupported={handsFree.isSupported}
            onToggleHandsFree={() => setHandsFreeEnabled((prev) => !prev)}
            onRunQuickCommand={(phrase) => void handleVoiceCommand(phrase)}
            onSpeakingChange={setIsVoiceSpeaking}
            airGestureEnabled={airGestureEnabled}
            onToggleAirGesture={() => setAirGestureEnabled((prev) => !prev)}
          />
        )}

        {activeTab === 'locate' && (
          <LocateView
            ownerProfile={state.ownerProfile}
            devices={state.devices}
            familyMembers={state.familyMembers}
            selectedDeviceId={selectedDeviceId}
            onSelectDevice={setSelectedDeviceId}
            onUpdateDevice={handleUpdateDevice}
            onAddDevice={handleAddDevice}
            onDeleteDevice={handleDeleteDevice}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileSetupView
            ownerProfile={state.ownerProfile}
            timetable={state.timetable}
            familyMembers={state.familyMembers}
            onSaveProfile={handleSaveOwnerProfile}
            onAddTimetableItem={handleAddTimetableItem}
            onUpdateTimetableItem={handleUpdateTimetableItem}
            onDeleteTimetableItem={handleDeleteTimetableItem}
            onToggleTimetableDone={handleToggleTimetableDone}
            onAddMember={handleAddMember}
            onUpdateMember={handleUpdateMember}
            onDeleteMember={handleDeleteMember}
          />
        )}

        {activeTab === 'memory' && (
          <MemoryVaultView
            memories={state.memories}
            onAddMemory={handleAddMemory}
            onUpdateMemory={handleUpdateMemory}
            onDeleteMemory={handleDeleteMemory}
            onOpenAssistant={() => setActiveTab('assistant')}
          />
        )}
      </main>

      {/* Quiet Footer with Smart TV View & Light/Dark Theme controls */}
      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Saathi Guard · Saved locally in this browser for Mobile, Laptop, Tablet, and Smart TV
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAirGestureEnabled((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                airGestureEnabled
                  ? 'border-blue-600 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50'
                  : 'border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
              <span>{airGestureEnabled ? 'Air Gesture On' : 'Air Gesture'}</span>
            </button>

            <button
              type="button"
              onClick={() => updateState((prev) => ({ ...prev, tvMode: !prev.tvMode }))}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                state.tvMode
                  ? 'border-blue-600 text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50'
                  : 'border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Tv className="w-3.5 h-3.5" />
              <span>{state.tvMode ? 'TV View On' : 'TV View'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                updateState((prev) => ({
                  ...prev,
                  theme: prev.theme === 'light' ? 'dark' : 'light',
                }))
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              {state.theme === 'light' ? (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light</span>
                </>
              )}
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Thumb-Zone Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'text-blue-700 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Floating Front-Camera Air Gesture Preview */}
      <AirGestureOverlay
        enabled={airGestureEnabled}
        isReady={airGesture.isReady}
        videoRef={airGesture.videoRef}
        lastDirection={airGesture.lastDirection}
        motionRatio={airGesture.motionRatio}
        sensitivity={airGesture.sensitivity}
        errorMessage={airGesture.errorMessage}
        onChangeSensitivity={airGesture.setSensitivity}
        onClose={() => setAirGestureEnabled(false)}
        onClearError={airGesture.clearError}
      />
    </div>
  );
}
