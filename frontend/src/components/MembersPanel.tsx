import { Plus } from 'lucide-react';
import { FormEvent, Fragment, useState } from 'react';
import { Member } from '../api/types';
import { Avatar } from './Avatar';
import { ListSkeleton } from './Skeleton';

interface MembersPanelProps {
  members: Member[];
  isLoading: boolean;
  onAddMember: (name: string) => Promise<void>;
  isAdding: boolean;
}

export function MembersPanel({
  members,
  isLoading,
  onAddMember,
  isAdding,
}: MembersPanelProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Member name is required');
      return;
    }
    setError(null);
    try {
      await onAddMember(trimmed);
      setName('');
      setIsEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add member');
    }
  }

  return (
    <section aria-labelledby="members-heading">
      <div className="flex items-center justify-between px-1 mb-2">
        <h2
          id="members-heading"
          className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]"
        >
          Members
        </h2>
        <span className="text-xs font-medium text-[#8E8E93] tabular-money">
          {members.length}
        </span>
      </div>

      {isLoading ? (
        <ListSkeleton rows={3} />
      ) : (
        <div className="grouped-surface overflow-hidden">
          {members.map((m, idx) => (
            <Fragment key={m.id}>
              {idx > 0 && <div className="h-px bg-[#E5E5EA] ml-[60px]" />}
              <div className="animate-item-in flex items-center gap-3 px-4 py-3 min-h-[52px]">
                <Avatar name={m.name} size="sm" />
                <span className="text-[15px] font-medium text-[#1C1C1E] truncate">
                  {m.name}
                </span>
              </div>
            </Fragment>
          ))}

          {members.length > 0 && <div className="h-px bg-[#E5E5EA] ml-4" />}

          {isEditing ? (
            <form onSubmit={handleSubmit} className="p-3 space-y-2 animate-item-in">
              <div className="flex gap-2">
                <label htmlFor="add-member-input" className="sr-only">
                  Member name
                </label>
                <input
                  id="add-member-input"
                  type="text"
                  autoFocus
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Member name..."
                  maxLength={100}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E5E5EA] bg-[#F2F2F7]/60 px-3 py-2 text-[15px] text-[#1C1C1E] focus:bg-white focus:border-[#007AFF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20"
                />
                <button
                  type="submit"
                  disabled={isAdding}
                  className="min-h-[44px] rounded-full bg-[#007AFF] hover:bg-[#0066D6] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 transition-colors shrink-0"
                >
                  {isAdding ? 'Adding...' : 'Add'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setName('');
                    setError(null);
                  }}
                  className="min-h-[44px] rounded-full px-3 py-2 text-sm font-medium text-[#6B7280] hover:bg-[#F2F2F7] transition-colors shrink-0"
                >
                  Cancel
                </button>
              </div>
              {error && (
                <p role="alert" className="text-xs font-medium text-[#D92D20]">
                  {error}
                </p>
              )}
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="w-full min-h-[52px] flex items-center gap-2.5 px-4 py-3 text-[15px] font-medium text-[#007AFF] hover:bg-[#F2F2F7]/60 transition-colors text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#007AFF]"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add member</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
