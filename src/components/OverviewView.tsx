import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CalendarClock,
  CheckCircle2,
  Circle,
  Hand,
  Laptop,
  MapPin,
  MessageSquareText,
  Mic,
  ShieldCheck,
  Smartphone,
  Tablet,
  Tv,
  UserCheck,
} from 'lucide-react';
import type {
  AppTab,
  DeviceType,
  FamilyMember,
  ManagedDevice,
  MemoryItem,
  OwnerProfile,
  TimetableItem,
} from '../types';
import { HERO_HUB_IMAGE } from '../utils/storage';
import { formatTimeShort } from '../utils/crypto';
import {
  formatClockTime,
  getGreetingByHour,
  getNextUpcomingTask,
  isDoneToday,
  isScheduledToday,
  sortTimetable,
} from '../utils/timetable';

interface OverviewViewProps {
  ownerProfile: OwnerProfile;
  timetable: TimetableItem[];
  devices: ManagedDevice[];
  familyMembers: FamilyMember[];
  memories: MemoryItem[];
  onNavigate: (tab: AppTab) => void;
  onOpenSetup: () => void;
  onLocateDevice: (deviceId: string) => void;
  onToggleTimetableDone: (id: string) => void;
  tvMode: boolean;
  handsFreeEnabled: boolean;
  onToggleHandsFree: () => void;
  airGestureEnabled: boolean;
  onToggleAirGesture: () => void;
}

function DeviceIcon({ type, className = 'w-5 h-5' }: { type: DeviceType; className?: string }) {
  switch (type) {
    case 'mobile':
      return <Smartphone className={className} />;
    case 'laptop':
      return <Laptop className={className} />;
    case 'tablet':
      return <Tablet className={className} />;
    case 'tv':
      return <Tv className={className} />;
  }
}

function deviceTypeLabel(type: DeviceType): string {
  switch (type) {
    case 'mobile':
      return 'Mobile';
    case 'laptop':
      return 'Laptop';
    case 'tablet':
      return 'Tablet';
    case 'tv':
      return 'Smart TV';
  }
}

export function OverviewView({
  ownerProfile,
  timetable,
  devices,
  familyMembers,
  memories,
  onNavigate,
  onOpenSetup,
  onLocateDevice,
  onToggleTimetableDone,
  tvMode,
  handsFreeEnabled,
  onToggleHandsFree,
  airGestureEnabled,
  onToggleAirGesture,
}: OverviewViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const primaryMobile = devices.find((d) => d.type === 'mobile') ?? devices[0];
  const alertDevices = devices.filter((d) => d.status === 'lost');
  const pinnedCount = devices.filter((d) => d.latitude !== null && d.longitude !== null).length;

  const todaySchedule = sortTimetable(timetable).filter((t) => isScheduledToday(t));
  const doneTodayCount = todaySchedule.filter((t) => isDoneToday(t)).length;
  const nextTask = getNextUpcomingTask(timetable);
  const greeting = getGreetingByHour();

  return (
    <div className="space-y-8">
      {/* Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-4">
            <p className="text-xs font-medium text-blue-700 dark:text-blue-400">
              {ownerProfile.name
                ? `${greeting}, ${ownerProfile.name}${ownerProfile.homeCity ? ` · ${ownerProfile.homeCity}` : ''}`
                : 'Multilingual AI · Device Locator · Voice Launcher · Memory Vault'}
            </p>
            <h1
              className={`font-display font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-tight [text-wrap:balance] ${
                tvMode ? 'text-4xl lg:text-5xl' : 'text-3xl sm:text-4xl'
              }`}
            >
              {ownerProfile.name
                ? `${ownerProfile.name}, aaj aapki kya madad karu?`
                : 'Har bhasha mein samajhne wala aapka personal AI saathi'}
            </h1>
            <p className="text-slate-600 dark:text-slate-300 text-base leading-relaxed max-w-2xl">
              {nextTask
                ? `Next timetable reminder: ${nextTask.title} at ${formatClockTime(nextTask.time)}. Apni problem kisi bhi bhasha mein boliye, timetable chat se update kariye, ya YouTube/WhatsApp/Maps seedhe kholiye.`
                : 'Apni problem kisi bhi language mein boliye ya likhiye. Apna daily timetable manage kariye, devices ki live GPS location dekhiye, aur apni cheezein Memory Vault mein yaad rakhwaiye.'}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenSetup}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-slate-200 text-white dark:text-slate-900 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserCheck className="w-4 h-4" />
              Change Name / Setup Profile
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <MessageSquareText className="w-4 h-4" />
              Ask Saathi AI
            </button>
            <button
              type="button"
              onClick={() => {
                if (primaryMobile) {
                  onLocateDevice(primaryMobile.id);
                } else {
                  onNavigate('locate');
                }
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <MapPin className="w-4 h-4" />
              Locate Mobile
            </button>
            <button
              type="button"
              onClick={onToggleHandsFree}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                handsFreeEnabled
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-700'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
              }`}
            >
              <Mic className="w-4 h-4" />
              {handsFreeEnabled ? 'Hands-Free On' : 'Hands-Free Mode'}
            </button>
            <button
              type="button"
              onClick={onToggleAirGesture}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                airGestureEnabled
                  ? 'border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-700'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100'
              }`}
            >
              <Hand className="w-4 h-4" />
              {airGestureEnabled ? 'Air Gesture On' : 'Air Gesture'}
            </button>
          </div>
          {ownerProfile.name.toLowerCase() === 'atyant' && (
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              First-time user? Click <strong className="text-slate-700 dark:text-slate-200">Change Name / Setup Profile</strong> to save your own name and daily timetable on this device permanently.
            </p>
          )}
        </div>

        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800 min-h-[240px]">
          {!heroImgFailed ? (
            <img
              src={HERO_HUB_IMAGE}
              alt="Smartphone, tablet, laptop, and smart TV connected in a bright living room"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full lg:h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900">
              <ShieldCheck className="w-12 h-12 text-blue-700 dark:text-blue-400 mb-3" />
              <p className="font-display font-semibold text-slate-900 dark:text-slate-100">
                Saathi Guard Device Hub
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Mobile, Laptop, Tablet, and Smart TV
              </p>
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-5">
            <p className="text-sm font-medium text-white">
              Works across Mobile, Laptop, Tablet &amp; Smart TV
            </p>
            <p className="text-xs text-slate-200 mt-0.5 tabular-nums">
              {familyMembers.length} saved contacts · {pinnedCount} GPS-pinned devices
            </p>
          </div>
        </div>
      </section>

      {/* Full-width 4-column summary strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5 sm:p-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Your devices</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
            {devices.length}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Phone · Laptop · Tablet · TV
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Today&apos;s schedule</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
            {todaySchedule.length > 0 ? `${doneTodayCount}/${todaySchedule.length}` : '0'}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {todaySchedule.length > 0 ? 'Tasks completed today' : 'Add tasks in Profile or Chat'}
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Remembered items</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
            {memories.length}
          </p>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Saved in AI Memory Vault
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">Device status</p>
          <div className="mt-2 flex items-center gap-2">
            {alertDevices.length > 0 ? (
              <>
                <AlertTriangle className="w-6 h-6 text-red-700 dark:text-red-400 shrink-0" />
                <span className="font-display text-2xl font-bold text-red-700 dark:text-red-400 tabular-nums">
                  {alertDevices.length} Lost
                </span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span className="font-display text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                  All Safe
                </span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {alertDevices.length > 0 ? 'Check Device Locator' : 'No lost device alerts'}
          </p>
        </div>
      </section>

      {/* Today's Timetable Reminder Card */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
            Today&apos;s timetable
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Edit schedule
          </button>
        </div>

        {todaySchedule.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CalendarClock className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-sm text-slate-900 dark:text-slate-100">
                  No tasks scheduled for today yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Add your daily routine in Profile settings or tell Saathi in chat (e.g., &ldquo;Add 7 AM workout&rdquo;).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="inline-flex items-center justify-center min-h-[40px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              Add Timetable
            </button>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {todaySchedule.slice(0, 6).map((item) => {
              const done = isDoneToday(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onToggleTimetableDone(item.id)}
                  className="w-full text-left p-4 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {done ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5">
                        <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                          {formatClockTime(item.time)}
                        </span>
                        <span
                          className={`text-sm font-medium truncate ${
                            done
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-50'
                          }`}
                        >
                          {item.title}
                        </span>
                      </div>
                      {item.note && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {item.note}
                        </p>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      done ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {done ? 'Done' : 'Mark done'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Core Workflows Row */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
            Quick actions
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Stored locally on this browser
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              tab: 'assistant' as AppTab,
              title: 'Speak in any language',
              desc: 'Ask questions by voice or text, hear answers aloud, and trigger smart app launches.',
              icon: MessageSquareText,
              cta: 'Open AI Chat',
            },
            {
              tab: 'locate' as AppTab,
              title: 'Find device location',
              desc: 'Capture real live GPS coordinates, view the map, and check last-seen history.',
              icon: MapPin,
              cta: 'Open Locator',
            },
            {
              tab: 'profile' as AppTab,
              title: 'My Profile & Contacts',
              desc: 'Set up your own name, details, and real phone numbers for hands-free voice calling.',
              icon: UserCheck,
              cta: 'Open Profile',
            },
            {
              tab: 'memory' as AppTab,
              title: 'Remember your items',
              desc: 'Save where keys, mobile, glasses, or papers are kept and ask anytime.',
              icon: Brain,
              cta: 'Open Vault',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => onNavigate(item.tab)}
                className="group text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-600/60 dark:hover:border-blue-500/60 rounded-2xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
              >
                <div>
                  <Icon className="w-5 h-5 text-blue-700 dark:text-blue-400 mb-3" />
                  <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-50">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 dark:text-blue-400">
                  {item.cta}
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Connected Devices Directory */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
            Your devices
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('locate')}
            className="text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Manage all devices
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
          {devices.map((device) => (
            <div
              key={device.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                  <DeviceIcon type={device.type} className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <h3 className="font-medium text-slate-900 dark:text-slate-50 truncate">
                      {device.name}
                    </h3>
                    {device.isCurrentDevice && (
                      <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                        · This browser
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                    <span>{deviceTypeLabel(device.type)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{device.ownerName}</span>
                    <span aria-hidden="true">·</span>
                    <span>Updated {formatTimeShort(device.lastSeenAt)}</span>
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 truncate">
                    {device.lastLocationLabel}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                    device.status === 'safe'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {device.status === 'safe' ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Safe
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Lost
                    </>
                  )}
                </span>

                <button
                  type="button"
                  onClick={() => onLocateDevice(device.id)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Locate
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
