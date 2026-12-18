import { ChevronDown, Plus, Split, X } from 'lucide-react';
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
    <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-[#E5E5EA]">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#007AFF] text-white flex items-center justify-center shadow-sm shrink-0">
            <Split className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="text-[15px] sm:text-base font-semibold tracking-tight text-[#1C1C1E] truncate">
            expense-splitter
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative">
            <label htmlFor="group-select" className="sr-only">
              Active Group
            </label>
            <select
              id="group-select"
              value={selectedGroupId ?? ''}
              onChange={(e) => onSelectGroup(Number(e.target.value))}
              className="appearance-none min-h-[40px] rounded-full border border-black/10 bg-[#F2F2F7] hover:bg-[#E5E5EA]/70 pl-3.5 pr-8 py-1.5 text-sm font-medium text-[#1C1C1E] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] max-w-[130px] sm:max-w-[200px] truncate"
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-[#8E8E93] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setShowNewGroup((v) => !v);
              setError(null);
            }}
            aria-expanded={showNewGroup}
            aria-label={showNewGroup ? 'Close new group form' : 'New Group'}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-sm font-medium text-[#007AFF] hover:bg-[#F2F2F7] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
          >
            {showNewGroup ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span className="hidden sm:inline">{showNewGroup ? 'Close' : 'New Group'}</span>
          </button>
        </div>
      </div>

      {showNewGroup && (
        <div className="border-t border-[#E5E5EA] bg-white/95 px-4 sm:px-6 py-3 animate-item-in">
          <form
            onSubmit={handleSubmit}
            className="max-w-[1100px] mx-auto flex flex-col sm:flex-row sm:items-center gap-2.5"
          >
            <label htmlFor="new-group-name" className="sr-only">
              New group name
            </label>
            <input
              id="new-group-name"
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="New group name (e.g. Ladakh Roadtrip)"
              maxLength={100}
              className="flex-1 max-w-sm min-h-[44px] rounded-xl border border-[#E5E5EA] bg-[#F2F2F7]/60 px-3.5 py-2 text-[15px] text-[#1C1C1E] focus:bg-white focus:border-[#007AFF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isCreatingGroup}
                className="min-h-[44px] rounded-full bg-[#007AFF] hover:bg-[#0066D6] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 transition-colors"
              >
                {isCreatingGroup ? 'Creating...' : 'Create Group'}
              </button>
              <button
                type="button"
                onClick={() => setShowNewGroup(false)}
                className="min-h-[44px] rounded-full px-3.5 py-2 text-sm font-medium text-[#6B7280] hover:bg-[#F2F2F7] transition-colors"
              >
                Cancel
              </button>
            </div>
            {error && <p className="text-xs font-medium text-[#D92D20]">{error}</p>}
          </form>
        </div>
      )}
    </header>
  );
}
