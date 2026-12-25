import { useMemo, useState } from 'react';
import { Brain, Edit3, MessageSquareText, Plus, Search, Trash2, X } from 'lucide-react';
import type { MemoryCategory, MemoryItem } from '../types';
import { MEMORY_CATEGORIES } from '../types';
import { formatTimeShort, generateId } from '../utils/crypto';

interface MemoryVaultViewProps {
  memories: MemoryItem[];
  onAddMemory: (item: MemoryItem) => void;
  onUpdateMemory: (item: MemoryItem) => void;
  onDeleteMemory: (id: string) => void;
  onOpenAssistant: () => void;
}

export function MemoryVaultView({
  memories,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onOpenAssistant,
}: MemoryVaultViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | MemoryCategory>('All');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [itemName, setItemName] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('Home Items');
  const [note, setNote] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return memories.filter((m) => {
      if (selectedCategory !== 'All' && m.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        m.itemName.toLowerCase().includes(q) ||
        m.location.toLowerCase().includes(q) ||
        (m.note || '').toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [memories, searchQuery, selectedCategory]);

  function openNewForm() {
    setEditingId(null);
    setItemName('');
    setLocation('');
    setCategory('Home Items');
    setNote('');
    setShowForm(true);
  }

  function openEditForm(item: MemoryItem) {
    setEditingId(item.id);
    setItemName(item.itemName);
    setLocation(item.location);
    setCategory(item.category);
    setNote(item.note || '');
    setShowForm(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!itemName.trim() || !location.trim()) return;

    const now = new Date().toISOString();
    if (editingId) {
      const existing = memories.find((m) => m.id === editingId);
      onUpdateMemory({
        id: editingId,
        itemName: itemName.trim(),
        location: location.trim(),
        category,
        note: note.trim() || undefined,
        source: existing?.source || 'manual',
        updatedAt: now,
      });
    } else {
      onAddMemory({
        id: generateId('mem'),
        itemName: itemName.trim(),
        location: location.trim(),
        category,
        note: note.trim() || undefined,
        source: 'manual',
        updatedAt: now,
      });
    }

    setShowForm(false);
    setEditingId(null);
    setItemName('');
    setLocation('');
    setNote('');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
            AI Memory Vault
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
            Jab aap apna mobile, chabi, chasma, ya koi bhi cheez kaha rakhi hai wo AI ko batate hain, Saathi use yahan yaad rakhta hai.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenAssistant}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageSquareText className="w-4 h-4" />
            Tell AI by Voice
          </button>
          <button
            type="button"
            onClick={showForm ? () => setShowForm(false) : openNewForm}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? 'Cancel' : 'Remember Item'}
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
        >
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-50">
            {editingId ? 'Update remembered item' : 'Save a new item location'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Item Name
              </label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g., Bike Keys, Wallet"
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Where is it kept?
              </label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Study table top drawer"
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MemoryCategory)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              >
                {MEMORY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Extra Note (optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Blue pouch inside"
                className="w-full min-h-[42px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[42px] px-5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors cursor-pointer"
            >
              {editingId ? 'Save Changes' : 'Save to Vault'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search keys, phone, documents, room..."
            className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl overflow-x-auto">
          {(['All', ...MEMORY_CATEGORIES] as Array<'All' | MemoryCategory>).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Vault List */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <Brain className="w-8 h-8 text-blue-700 dark:text-blue-400 mx-auto" />
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-50">
            No matching memories found
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Add an item location manually or simply tell Saathi AI in chat where you kept something.
          </p>
          <button
            type="button"
            onClick={openNewForm}
            className="mt-2 inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Save First Item
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="space-y-1 min-w-0">
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-50">
                  {item.itemName}
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-200">{item.location}</p>
                {item.note && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.note}</p>
                )}
                <p className="text-xs text-slate-500 dark:text-slate-400 pt-1 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.source === 'ai' ? 'Remembered by AI' : 'Added manually'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatTimeShort(item.updatedAt)}</span>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditForm(item)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteMemory(item.id)}
                  className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-lg text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  aria-label={`Delete ${item.itemName}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
