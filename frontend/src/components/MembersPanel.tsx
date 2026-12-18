import { UserPlus, Users } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Member } from '../api/types';
import { PanelSkeleton } from './Skeleton';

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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add member');
    }
  }

  return (
    <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">Members</h2>
        </div>
        <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
          {members.length}
        </span>
      </div>

      {isLoading ? (
        <PanelSkeleton rows={3} />
      ) : members.length === 0 ? (
        <p className="text-sm text-slate-500 py-3">No members yet. Add someone to start splitting.</p>
      ) : (
        <ul className="flex flex-wrap gap-2 mb-4">
          {members.map((m) => (
            <li
              key={m.id}
              className="inline-flex items-center gap-2 rounded-full bg-slate-100 border border-slate-200/80 px-3 py-1 text-sm font-medium text-slate-800"
            >
              <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-xs font-semibold flex items-center justify-center">
                {m.name.charAt(0).toUpperCase()}
              </span>
              {m.name}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="space-y-1.5">
        <div className="flex gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Add member name..."
            maxLength={100}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <button
            type="submit"
            disabled={isAdding}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span>{isAdding ? 'Adding...' : 'Add'}</span>
          </button>
        </div>
        {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}
      </form>
    </section>
  );
}

