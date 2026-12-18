import { Plus, Wallet } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Group } from '../api/types';

interface HeaderProps {
  groups: Group[];
  selectedGroupId: number | undefined;
  onSelectGroup: (groupId: number) => void;
  onCreateGroup: (name: string) => Promise<void>;
  isCreatingGroup: boolean;
}

export function Header({
  groups,
  selectedGroupId,
  onSelectGroup,
  onCreateGroup,
  isCreatingGroup,
}: HeaderProps) {
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = groupName.trim();
    if (!trimmed) {
      setError('Group name is required');
      return;
    }
    setError(null);
    try {
      await onCreateGroup(trimmed);
      setGroupName('');
      setShowNewGroup(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create group');
    }
  }

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-semibold text-slate-900 leading-tight">
              expense-splitter
            </h1>
            <p className="text-xs text-slate-500 hidden sm:block">
              Exact paise ledger &amp; group settlement
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="group-select" className="sr-only">
            Active Group
          </label>
          <select
            id="group-select"
            value={selectedGroupId ?? ''}
            onChange={(e) => onSelectGroup(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setShowNewGroup((v) => !v);
              setError(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New Group</span>
          </button>
        </div>
      </div>

      {showNewGroup && (
        <div className="border-t border-slate-100 bg-slate-50/80 px-4 sm:px-6 lg:px-8 py-3">
          <form
            onSubmit={handleSubmit}
            className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center gap-2"
          >
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g. Ladakh Roadtrip"
              maxLength={100}
              className="flex-1 max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isCreatingGroup}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {isCreatingGroup ? 'Creating...' : 'Create'}
              </button>
              <button
                type="button"
                onClick={() => setShowNewGroup(false)}
                className="rounded-lg px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-200/60"
              >
                Cancel
              </button>
            </div>
            {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
          </form>
        </div>
      )}
    </header>
  );
}

