import type {
  TimetableChangeSummary,
  TimetableItem,
  TimetableRepeat,
  TimetableUpdateAction,
} from '../types';
import { generateId } from './crypto';

export function todayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isDoneToday(item: TimetableItem, date = new Date()): boolean {
  return item.completedDate === todayDateKey(date);
}

export function isScheduledToday(item: TimetableItem, date = new Date()): boolean {
  const day = date.getDay(); // 0 = Sun, 6 = Sat
  const isWeekend = day === 0 || day === 6;
  if (item.days === 'weekdays') return !isWeekend;
  if (item.days === 'weekends') return isWeekend;
  return true;
}

export function normalizeTimeString(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const m24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    const h = Number(m24[1]);
    const min = Number(m24[2]);
    if (h >= 0 && h <= 23 && min >= 0 && min <= 59) {
      return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
  }
  const m12 = trimmed.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (m12) {
    let h = Number(m12[1]);
    const min = m12[2] ? Number(m12[2]) : 0;
    const period = m12[3].toLowerCase();
    if (h >= 1 && h <= 12 && min >= 0 && min <= 59) {
      if (period === 'pm' && h !== 12) h += 12;
      if (period === 'am' && h === 12) h = 0;
      return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
  }
  return null;
}

export function formatClockTime(hhmm: string): string {
  const match = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (!match) return hhmm;
  const hour24 = Number(match[1]);
  const min = match[2];
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${min} ${suffix}`;
}

export function sortTimetable(items: TimetableItem[]): TimetableItem[] {
  return [...items].sort((a, b) => a.time.localeCompare(b.time) || a.title.localeCompare(b.title));
}

export function repeatLabel(days: TimetableRepeat): string {
  switch (days) {
    case 'daily':
      return 'Daily';
    case 'weekdays':
      return 'Weekdays';
    case 'weekends':
      return 'Weekends';
  }
}

export function getGreetingByHour(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function getCurrentMinutes(date = new Date()): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function timeToMinutes(hhmm: string): number {
  const match = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function getNextUpcomingTask(items: TimetableItem[], date = new Date()): TimetableItem | null {
  const nowMin = getCurrentMinutes(date);
  const todayTasks = sortTimetable(items).filter(
    (item) => isScheduledToday(item, date) && !isDoneToday(item, date),
  );
  if (todayTasks.length === 0) return null;
  return todayTasks.find((t) => timeToMinutes(t.time) >= nowMin - 15) ?? todayTasks[0];
}

export function normalizeRepeat(raw?: string): TimetableRepeat {
  if (raw === 'weekdays' || raw === 'weekends' || raw === 'daily') return raw;
  return 'daily';
}

export function applyTimetableUpdates(
  current: TimetableItem[],
  updates: TimetableUpdateAction[],
): { nextTimetable: TimetableItem[]; changes: TimetableChangeSummary[] } {
  let next = [...current];
  const changes: TimetableChangeSummary[] = [];
  const today = todayDateKey();
  const nowIso = new Date().toISOString();

  for (const upd of updates) {
    if (!upd || !upd.action) continue;

    if (upd.action === 'add') {
      const title = upd.title?.trim();
      const time = normalizeTimeString(upd.time) || '09:00';
      if (!title) continue;
      const newItem: TimetableItem = {
        id: generateId('tt'),
        time,
        title,
        note: upd.note?.trim() || undefined,
        days: normalizeRepeat(upd.days),
        updatedAt: nowIso,
      };
      next.push(newItem);
      changes.push({
        action: 'add',
        summary: `Added ${formatClockTime(time)} — ${title}`,
      });
    } else if (upd.action === 'update') {
      const targetIdx = findTargetIndex(next, upd);
      if (targetIdx < 0) continue;
      const existing = next[targetIdx];
      const time = normalizeTimeString(upd.time) || existing.time;
      const title = upd.title?.trim() || existing.title;
      const days = upd.days ? normalizeRepeat(upd.days) : existing.days;
      const note = upd.note !== undefined ? upd.note.trim() || undefined : existing.note;
      next[targetIdx] = {
        ...existing,
        time,
        title,
        days,
        note,
        updatedAt: nowIso,
      };
      changes.push({
        action: 'update',
        summary: `Updated ${formatClockTime(time)} — ${title}`,
      });
    } else if (upd.action === 'remove') {
      const targetIdx = findTargetIndex(next, upd);
      if (targetIdx < 0) continue;
      const removed = next[targetIdx];
      next.splice(targetIdx, 1);
      changes.push({
        action: 'remove',
        summary: `Removed ${formatClockTime(removed.time)} — ${removed.title}`,
      });
    } else if (upd.action === 'toggle_done') {
      const targetIdx = findTargetIndex(next, upd);
      if (targetIdx < 0) continue;
      const existing = next[targetIdx];
      const markDone = upd.completed !== undefined ? upd.completed : !isDoneToday(existing);
      next[targetIdx] = {
        ...existing,
        completedDate: markDone ? today : undefined,
        updatedAt: nowIso,
      };
      changes.push({
        action: 'toggle_done',
        summary: `${markDone ? 'Marked done' : 'Marked pending'}: ${existing.title}`,
      });
    }
  }

  return { nextTimetable: sortTimetable(next), changes };
}

function findTargetIndex(items: TimetableItem[], upd: TimetableUpdateAction): number {
  if (upd.id) {
    const byId = items.findIndex((i) => i.id === upd.id);
    if (byId >= 0) return byId;
  }
  const titleLower = upd.title?.trim().toLowerCase();
  const timeNorm = normalizeTimeString(upd.time);
  if (titleLower && timeNorm) {
    const exact = items.findIndex(
      (i) => i.time === timeNorm && i.title.toLowerCase().includes(titleLower),
    );
    if (exact >= 0) return exact;
  }
  if (titleLower) {
    const byTitle = items.findIndex(
      (i) => i.title.toLowerCase().includes(titleLower) || titleLower.includes(i.title.toLowerCase()),
    );
    if (byTitle >= 0) return byTitle;
  }
  if (timeNorm) {
    return items.findIndex((i) => i.time === timeNorm);
  }
  return -1;
}

export function buildPersonalizedGreeting(name: string, timetable: TimetableItem[]): string {
  const cleanName = name.trim();
  const greeting = getGreetingByHour();
  const nextTask = getNextUpcomingTask(timetable);

  if (!cleanName) {
    return `${greeting}! Main Saathi hoon — aapka multilingual AI assistant. Aap kisi bhi bhasha mein apni problem bata sakte hain, cheezein yaad rakhwa sakte hain, aur apna daily timetable manage kar sakte hain.`;
  }

  if (nextTask) {
    return `${greeting}, ${cleanName}! Main Saathi hoon. Aaj ka aapka next timetable task hai: ${nextTask.title} (${formatClockTime(nextTask.time)}). Aap kisi bhi bhasha mein mujhse madad le sakte hain, ya chat mein apna naam aur schedule kabhi bhi update kar sakte hain.`;
  }

  return `${greeting}, ${cleanName}! Main Saathi hoon — aapka multilingual AI assistant. Aap kisi bhi bhasha mein baat kar sakte hain, apni cheezein Memory Vault mein save karwa sakte hain, ya mujhe bol kar apna daily timetable add aur edit kar sakte hain.`;
}
