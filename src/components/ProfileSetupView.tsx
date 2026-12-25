import { useEffect, useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  KeyRound,
  Phone,
  Plus,
  Save,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import type {
  FamilyMember,
  FamilyRole,
  OwnerProfile,
  TimetableItem,
  TimetableRepeat,
} from '../types';
import { formatTimeShort, generateId, hashPin } from '../utils/crypto';
import {
  formatClockTime,
  isDoneToday,
  isScheduledToday,
  repeatLabel,
  sortTimetable,
} from '../utils/timetable';

interface ProfileSetupViewProps {
  ownerProfile: OwnerProfile;
  timetable: TimetableItem[];
  familyMembers: FamilyMember[];
  onSaveProfile: (profile: OwnerProfile) => void;
  onAddTimetableItem: (item: TimetableItem) => void;
  onUpdateTimetableItem: (item: TimetableItem) => void;
  onDeleteTimetableItem: (id: string) => void;
  onToggleTimetableDone: (id: string) => void;
  onAddMember: (member: FamilyMember) => void;
  onUpdateMember: (member: FamilyMember) => void;
  onDeleteMember: (id: string) => void;
}

function roleLabel(role: FamilyRole): string {
  switch (role) {
    case 'owner':
      return 'Owner';
    case 'spouse':
      return 'Spouse / Partner';
    case 'child':
      return 'Child';
    case 'parent':
      return 'Parent';
    case 'other':
      return 'Trusted Contact';
  }
}

export function ProfileSetupView({
  ownerProfile,
  timetable,
  familyMembers,
  onSaveProfile,
  onAddTimetableItem,
  onUpdateTimetableItem,
  onDeleteTimetableItem,
  onToggleTimetableDone,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
}: ProfileSetupViewProps) {
  const [profileName, setProfileName] = useState(ownerProfile.name);
  const [profileEmail, setProfileEmail] = useState(ownerProfile.email);
  const [profilePhone, setProfilePhone] = useState(ownerProfile.phone);
  const [profileCity, setProfileCity] = useState(ownerProfile.homeCity);
  const [savedBanner, setSavedBanner] = useState(false);

  // Sync profile inputs if user changes their name via AI Chat
  useEffect(() => {
    setProfileName(ownerProfile.name);
    setProfileEmail(ownerProfile.email);
    setProfilePhone(ownerProfile.phone);
    setProfileCity(ownerProfile.homeCity);
  }, [ownerProfile.name, ownerProfile.email, ownerProfile.phone, ownerProfile.homeCity]);

  // Custom PIN state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [showPins, setShowPins] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);

  // Timetable state
  const [showAddTask, setShowAddTask] = useState(false);
  const [taskTime, setTaskTime] = useState('08:00');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDays, setTaskDays] = useState<TimetableRepeat>('daily');
  const [taskNote, setTaskNote] = useState('');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTaskTime, setEditTaskTime] = useState('08:00');
  const [editTaskTitle, setEditTaskTitle] = useState('');
  const [editTaskDays, setEditTaskDays] = useState<TimetableRepeat>('daily');
  const [editTaskNote, setEditTaskNote] = useState('');

  // Contacts state
  const [showAddForm, setShowAddForm] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactRole, setContactRole] = useState<FamilyRole>('spouse');
  const [contactPhone, setContactPhone] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const sortedTasks = sortTimetable(timetable);
  const todayTasks = sortedTasks.filter((t) => isScheduledToday(t));
  const doneTodayCount = todayTasks.filter((t) => isDoneToday(t)).length;

  function handleSaveOwner(e: React.FormEvent) {
    e.preventDefault();
    const cleanedName = profileName.trim();
    if (!cleanedName) return;

    onSaveProfile({
      ...ownerProfile,
      name: cleanedName,
      email: profileEmail.trim(),
      phone: profilePhone.trim(),
      homeCity: profileCity.trim(),
      onboardingComplete: true,
      updatedAt: new Date().toISOString(),
    });
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 3000);
  }

  async function handleSavePin(e: React.FormEvent) {
    e.preventDefault();
    setPinError(null);
    setPinSuccess(null);

    if (ownerProfile.pinHash) {
      const enteredHash = await hashPin(currentPin.trim());
      if (enteredHash !== ownerProfile.pinHash) {
        setPinError('Current PIN does not match.');
        return;
      }
    }

    const cleanNew = newPin.trim();
    if (!/^\d{4,6}$/.test(cleanNew)) {
      setPinError('New PIN must be 4 to 6 digits.');
      return;
    }
    if (cleanNew !== confirmNewPin.trim()) {
      setPinError('New PIN and Confirm PIN do not match.');
      return;
    }

    const nextHash = await hashPin(cleanNew);
    onSaveProfile({
      ...ownerProfile,
      pinHash: nextHash,
      onboardingComplete: true,
      updatedAt: new Date().toISOString(),
    });
    setCurrentPin('');
    setNewPin('');
    setConfirmNewPin('');
    setPinSuccess('Custom PIN saved securely on this device.');
    window.setTimeout(() => setPinSuccess(null), 3500);
  }

  function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim() || !taskTime) return;
    onAddTimetableItem({
      id: generateId('tt'),
      time: taskTime,
      title: taskTitle.trim(),
      note: taskNote.trim() || undefined,
      days: taskDays,
      updatedAt: new Date().toISOString(),
    });
    setTaskTitle('');
    setTaskNote('');
    setShowAddTask(false);
  }

  function startEditTask(item: TimetableItem) {
    setEditingTaskId(item.id);
    setEditTaskTime(item.time);
    setEditTaskTitle(item.title);
    setEditTaskDays(item.days);
    setEditTaskNote(item.note || '');
  }

  function saveEditTask(item: TimetableItem) {
    if (!editTaskTitle.trim() || !editTaskTime) return;
    onUpdateTimetableItem({
      ...item,
      time: editTaskTime,
      title: editTaskTitle.trim(),
      days: editTaskDays,
      note: editTaskNote.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    setEditingTaskId(null);
  }

  function handleAddContact(e: React.FormEvent) {
    e.preventDefault();
    if (!contactName.trim()) return;
    onAddMember({
      id: generateId('fam'),
      name: contactName.trim(),
      role: contactRole,
      phone: contactPhone.trim() || undefined,
      addedAt: new Date().toISOString(),
    });
    setContactName('');
    setContactPhone('');
    setShowAddForm(false);
  }

  function startEdit(member: FamilyMember) {
    setEditingId(member.id);
    setEditName(member.name);
    setEditPhone(member.phone || '');
  }

  function saveEdit(member: FamilyMember) {
    if (!editName.trim()) return;
    onUpdateMember({
      ...member,
      name: editName.trim(),
      phone: editPhone.trim() || undefined,
    });
    setEditingId(null);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
          My Profile, PIN &amp; Daily Timetable
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
          Apna naam, custom PIN, daily schedule aur family contacts yahan manage karein. Aap AI Chat mein bol kar bhi apna naam ya timetable kabhi bhi update kar sakte hain.
        </p>
      </div>

      {/* Owner Profile Form */}
      <form
        onSubmit={handleSaveOwner}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center font-display font-bold text-lg shrink-0">
            {profileName.trim() ? profileName.trim().charAt(0).toUpperCase() : <User className="w-5 h-5" />}
          </div>
          <div>
            <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-50">
              {ownerProfile.name ? ownerProfile.name : 'Set up your profile'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {ownerProfile.updatedAt
                ? `Last updated ${formatTimeShort(ownerProfile.updatedAt)} · Saved locally on this device`
                : 'Enter your details below'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="owner-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Your Full Name *
            </label>
            <input
              id="owner-name"
              type="text"
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Enter your name"
              className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="owner-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Your Phone Number
            </label>
            <input
              id="owner-phone"
              type="tel"
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              placeholder="+91 ..."
              className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="owner-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Email (optional)
            </label>
            <input
              id="owner-email"
              type="email"
              value={profileEmail}
              onChange={(e) => setProfileEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="owner-city" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Home City / Area (optional)
            </label>
            <input
              id="owner-city"
              type="text"
              value={profileCity}
              onChange={(e) => setProfileCity(e.target.value)}
              placeholder="e.g., Delhi, Mumbai, Jaipur"
              className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {savedBanner ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="w-4 h-4" />
              Profile saved locally
            </span>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Saathi AI always greets and addresses you by your saved name.
            </span>
          )}

          <button
            type="submit"
            className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            Save Profile
          </button>
        </div>
      </form>

      {/* Daily Timetable / Schedule Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
              Daily Timetable &amp; Schedule ({todayTasks.length > 0 ? `${doneTodayCount}/${todayTasks.length} done today` : timetable.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Saathi reminds you about these tasks automatically. You can also update them by chatting (e.g., &ldquo;Add 7 AM walk&rdquo; or &ldquo;Mark gym done&rdquo;).
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddTask((prev) => !prev)}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-white dark:text-slate-900 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {showAddTask ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showAddTask ? 'Cancel' : 'Add Task'}
          </button>
        </div>

        {showAddTask && (
          <form
            onSubmit={handleCreateTask}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Time *
                </label>
                <input
                  type="time"
                  required
                  value={taskTime}
                  onChange={(e) => setTaskTime(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-6">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Task / Routine *
                </label>
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="e.g., Morning walk, Study, Medicine"
                  className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Repeat
                </label>
                <select
                  value={taskDays}
                  onChange={(e) => setTaskDays(e.target.value as TimetableRepeat)}
                  className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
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
                placeholder="Optional note (e.g., drink water first)"
                className="flex-1 min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                Save Task
              </button>
            </div>
          </form>
        )}

        {sortedTasks.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2">
            <CalendarClock className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="font-display font-semibold text-base text-slate-900 dark:text-slate-50">
              No timetable tasks yet
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Add your daily schedule here or tell Saathi in chat, like &ldquo;Subah 7 baje yoga add karo&rdquo;.
            </p>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {sortedTasks.map((item) => {
              const isEditing = editingTaskId === item.id;
              const done = isDoneToday(item);
              const activeToday = isScheduledToday(item);
              return (
                <div key={item.id} className="p-4 sm:p-5">
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <input
                          type="time"
                          value={editTaskTime}
                          onChange={(e) => setEditTaskTime(e.target.value)}
                          className="sm:col-span-3 min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                        />
                        <input
                          type="text"
                          value={editTaskTitle}
                          onChange={(e) => setEditTaskTitle(e.target.value)}
                          placeholder="Task name"
                          className="sm:col-span-6 min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                        />
                        <select
                          value={editTaskDays}
                          onChange={(e) => setEditTaskDays(e.target.value as TimetableRepeat)}
                          className="sm:col-span-3 min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                        >
                          <option value="daily">Daily</option>
                          <option value="weekdays">Weekdays</option>
                          <option value="weekends">Weekends</option>
                        </select>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={editTaskNote}
                          onChange={(e) => setEditTaskNote(e.target.value)}
                          placeholder="Optional note"
                          className="flex-1 min-w-[180px] min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => saveEditTask(item)}
                          className="min-h-[38px] px-4 rounded-lg bg-blue-700 text-white text-xs font-medium cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTaskId(null)}
                          className="min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => onToggleTimetableDone(item.id)}
                          aria-label={done ? `Mark ${item.title} not done` : `Mark ${item.title} done`}
                          className="mt-0.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer shrink-0"
                        >
                          {done ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="w-5 h-5" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                            <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                              {formatClockTime(item.time)}
                            </span>
                            <span
                              className={`text-sm font-medium ${
                                done
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-900 dark:text-slate-50'
                              }`}
                            >
                              {item.title}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {repeatLabel(item.days)}
                            {!activeToday ? ' · Not scheduled today' : ''}
                            {item.note ? ` · ${item.note}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 pl-8 sm:pl-0 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditTask(item)}
                          className="text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTimetableItem(item.id)}
                          className="inline-flex items-center gap-1 text-xs text-red-700 dark:text-red-400 hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Custom Personal PIN Settings */}
      <form
        onSubmit={(e) => void handleSavePin(e)}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-50">
                Custom Security PIN
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {ownerProfile.pinHash
                  ? 'Custom PIN is set and stored as an encrypted hash on this device.'
                  : 'No custom PIN configured yet — set a 4 to 6 digit PIN below.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPins((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            {showPins ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {showPins ? 'Hide' : 'Show'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {ownerProfile.pinHash && (
            <div>
              <label htmlFor="pin-current" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Current PIN
              </label>
              <input
                id="pin-current"
                type={showPins ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={6}
                required
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="••••"
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100"
              />
            </div>
          )}

          <div>
            <label htmlFor="pin-new" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              {ownerProfile.pinHash ? 'New PIN (4–6 digits)' : 'Set PIN (4–6 digits)'}
            </label>
            <input
              id="pin-new"
              type={showPins ? 'text' : 'password'}
              inputMode="numeric"
              maxLength={6}
              required
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••"
              className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="pin-confirm" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Confirm PIN
            </label>
            <input
              id="pin-confirm"
              type={showPins ? 'text' : 'password'}
              inputMode="numeric"
              maxLength={6}
              required
              value={confirmNewPin}
              onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••"
              className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-xs">
            {pinError && (
              <span className="font-medium text-red-700 dark:text-red-400">{pinError}</span>
            )}
            {pinSuccess && (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                <Check className="w-4 h-4" />
                {pinSuccess}
              </span>
            )}
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-white dark:text-slate-900 text-xs font-medium transition-colors cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {ownerProfile.pinHash ? 'Update PIN' : 'Save PIN'}
          </button>
        </div>
      </form>

      {/* Family & Emergency Voice-Call Contacts */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-50">
              Family &amp; Voice Call Contacts ({familyMembers.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Save real contacts so voice commands like &ldquo;Call Mom&rdquo; or &ldquo;Call [Name]&rdquo; dial them instantly.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-white dark:text-slate-900 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showAddForm ? 'Cancel' : 'Add Contact'}
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddContact}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Name *
              </label>
              <input
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Enter contact name"
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Relationship
              </label>
              <select
                value={contactRole}
                onChange={(e) => setContactRole(e.target.value as FamilyRole)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="spouse">Spouse / Partner</option>
                <option value="parent">Parent</option>
                <option value="child">Child</option>
                <option value="other">Trusted Contact</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Phone Number
              </label>
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Save Contact
            </button>
          </form>
        )}

        {familyMembers.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="font-display font-semibold text-base text-slate-900 dark:text-slate-50">
              No contacts added yet
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Add your real spouse, parents, children, or trusted friends so you can assign devices or call them by voice.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {familyMembers.map((member) => {
              const isEditing = editingId === member.id;
              return (
                <div
                  key={member.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
                        placeholder="Name"
                      />
                      <input
                        type="tel"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="w-full min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100"
                        placeholder="Phone number"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(member)}
                          className="min-h-[36px] px-3 rounded-lg bg-blue-700 text-white text-xs font-medium cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 flex items-center justify-center font-display font-semibold text-base shrink-0">
                          {member.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-50 truncate">
                            {member.name}
                          </h3>
                          <p className="text-xs text-blue-700 dark:text-blue-400 font-medium">
                            {roleLabel(member.role)}
                          </p>
                          {member.phone && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-mono flex items-center gap-1">
                              <Phone className="w-3 h-3 shrink-0" />
                              <span>{member.phone}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          {member.phone && (
                            <a
                              href={`tel:${member.phone.replace(/[^\d+]/g, '')}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              Call
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => startEdit(member)}
                            className="text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                          >
                            Edit
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onDeleteMember(member.id)}
                          className="inline-flex items-center gap-1 text-xs text-red-700 dark:text-red-400 hover:underline cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
