import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import type { OwnerProfile, TimetableItem, TimetableRepeat } from '../types';
import { generateId, hashPin } from '../utils/crypto';
import { formatClockTime, repeatLabel, sortTimetable } from '../utils/timetable';

interface OnboardingViewProps {
  initialProfile: OwnerProfile;
  initialTimetable: TimetableItem[];
  onComplete: (profile: OwnerProfile, timetable: TimetableItem[]) => void;
  onCancel?: () => void;
}

export function OnboardingView({
  initialProfile,
  initialTimetable,
  onComplete,
  onCancel,
}: OnboardingViewProps) {
  const [step, setStep] = useState<1 | 2>(1);

  const [name, setName] = useState(initialProfile.name);
  const [homeCity, setHomeCity] = useState(initialProfile.homeCity);
  const [phone, setPhone] = useState(initialProfile.phone);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [tasks, setTasks] = useState<TimetableItem[]>(sortTimetable(initialTimetable));
  const [taskTime, setTaskTime] = useState('07:00');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDays, setTaskDays] = useState<TimetableRepeat>('daily');
  const [taskNote, setTaskNote] = useState('');

  function handleNextStep(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('Please enter your name so Saathi can greet you personally.');
      return;
    }

    const cleanPin = pin.trim();
    const cleanConfirm = confirmPin.trim();
    if (cleanPin || cleanConfirm) {
      if (!/^\d{4,6}$/.test(cleanPin)) {
        setErrorMsg('Please set a custom 4 to 6 digit numeric PIN.');
        return;
      }
      if (cleanPin !== cleanConfirm) {
        setErrorMsg('PIN and Confirm PIN do not match.');
        return;
      }
    }

    setStep(2);
  }

  function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim() || !taskTime) return;

    const newItem: TimetableItem = {
      id: generateId('tt'),
      time: taskTime,
      title: taskTitle.trim(),
      note: taskNote.trim() || undefined,
      days: taskDays,
      updatedAt: new Date().toISOString(),
    };
    setTasks((prev) => sortTimetable([...prev, newItem]));
    setTaskTitle('');
    setTaskNote('');
  }

  function handleRemoveTask(id: string) {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }

  async function handleFinish() {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const cleanPin = pin.trim();
      const pinHash = cleanPin ? await hashPin(cleanPin) : initialProfile.pinHash;
      const now = new Date().toISOString();
      const profile: OwnerProfile = {
        ...initialProfile,
        name: name.trim(),
        homeCity: homeCity.trim(),
        phone: phone.trim(),
        pinHash,
        onboardingComplete: true,
        updatedAt: now,
      };
      onComplete(profile, sortTimetable(tasks));
    } catch {
      setErrorMsg('Could not save your profile locally. Please try again.');
      setIsSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-center px-4 py-8 sm:px-6">
      <div className="max-w-2xl w-full mx-auto space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-blue-700 text-white mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Welcome to Saathi Guard
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Apna naam, custom PIN, aur daily timetable set karein. Yeh sab aapke browser mein privately save rehta hai.
          </p>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-3 text-xs font-medium">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              step === 1
                ? 'bg-blue-700 text-white'
                : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {step > 1 ? <Check className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
            1. Name &amp; PIN
          </button>
          <span className="w-6 h-px bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              if (
                name.trim() &&
                ((!pin.trim() && !confirmPin.trim()) ||
                  (/^\d{4,6}$/.test(pin.trim()) && pin.trim() === confirmPin.trim()))
              ) {
                setStep(2);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              step === 2
                ? 'bg-blue-700 text-white'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            2. Daily Timetable
          </button>
        </div>

        {/* Main Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
          {step === 1 ? (
            <form onSubmit={handleNextStep} className="space-y-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Set up your personal profile
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Saathi AI will always greet and address you by this name.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="onb-name"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Your Full Name *
                  </label>
                  <input
                    id="onb-name"
                    type="text"
                    required
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onb-pin"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Custom PIN (4–6 digits, optional)
                  </label>
                  <div className="relative">
                    <input
                      id="onb-pin"
                      type={showPin ? 'text' : 'password'}
                      inputMode="numeric"
                      maxLength={6}
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder={initialProfile.pinHash ? 'Leave blank to keep PIN' : '••••'}
                      className="w-full min-h-[44px] pl-3.5 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 placeholder:tracking-normal placeholder:font-sans"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((prev) => !prev)}
                      aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="onb-confirm-pin"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Confirm PIN
                  </label>
                  <input
                    id="onb-confirm-pin"
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={6}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Confirm new PIN"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 placeholder:tracking-normal placeholder:font-sans"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onb-phone"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Phone Number (optional)
                  </label>
                  <input
                    id="onb-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 ..."
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onb-city"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Home City / Area (optional)
                  </label>
                  <input
                    id="onb-city"
                    type="text"
                    value={homeCity}
                    onChange={(e) => setHomeCity(e.target.value)}
                    placeholder="e.g., Delhi, Mumbai, Jaipur"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3">
                <KeyRound className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Your PIN is encrypted (SHA-256 hashed) and stored only on this device. No personal details are shared with other users.
                </span>
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-3.5 py-2.5">
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {onCancel ? (
                  <button
                    type="button"
                    onClick={onCancel}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  Continue to Timetable
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
                  Hi {name.trim()} — add your daily timetable
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Add tasks you want Saathi to remind you about. You can skip this or update your schedule anytime via settings or AI Chat.
                </p>
              </div>

              <form
                onSubmit={handleAddTask}
                className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Time
                    </label>
                    <input
                      type="time"
                      value={taskTime}
                      onChange={(e) => setTaskTime(e.target.value)}
                      required
                      className="w-full min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Task / Routine *
                    </label>
                    <input
                      type="text"
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder="e.g., Morning walk, Study, Medicine"
                      required
                      className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Repeat
                    </label>
                    <select
                      value={taskDays}
                      onChange={(e) => setTaskDays(e.target.value as TimetableRepeat)}
                      className="w-full min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="daily">Daily</option>
                      <option value="weekdays">Weekdays</option>
                      <option value="weekends">Weekends</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={taskNote}
                    onChange={(e) => setTaskNote(e.target.value)}
                    placeholder="Optional note (e.g., before breakfast)"
                    className="flex-1 min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 rounded-lg bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Add Task
                  </button>
                </div>
              </form>

              {tasks.length === 0 ? (
                <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No timetable tasks added yet. Add one above or click below to finish and add them anytime later.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-slate-900"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums shrink-0">
                            {formatClockTime(task.time)}
                          </span>
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {task.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {repeatLabel(task.days)}
                          {task.note ? ` · ${task.note}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveTask(task.id)}
                        aria-label={`Remove ${task.title}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {errorMsg && (
                <p className="text-xs font-medium text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-3.5 py-2.5">
                  {errorMsg}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleFinish()}
                  className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {tasks.length > 0 ? 'Save & Open Saathi Guard' : 'Skip for Now & Open App'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
