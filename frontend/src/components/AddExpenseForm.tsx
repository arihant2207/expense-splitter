import { PlusCircle } from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { CreateExpensePayload, Member } from '../api/types';
import {
  computeEqualSplitPreview,
  formatPaiseINR,
  parseRupeesToPaise,
} from '../domain/splitPreview';

interface AddExpenseFormProps {
  groupId: number | undefined;
  members: Member[];
  onCreateExpense: (payload: CreateExpensePayload) => Promise<void>;
  isSubmitting: boolean;
}

export function AddExpenseForm({
  groupId,
  members,
  onCreateExpense,
  isSubmitting,
}: AddExpenseFormProps) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState<number>(0);
  const [excludedIds, setExcludedIds] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  const effectivePaidBy = useMemo(() => {
    if (members.length === 0) return 0;
    return members.some((m) => m.id === paidBy) ? paidBy : members[0].id;
  }, [members, paidBy]);

  const selectedIds = useMemo(
    () =>
      members
        .map((m) => m.id)
        .filter((id) => id === effectivePaidBy || !excludedIds.includes(id)),
    [members, effectivePaidBy, excludedIds],
  );

  function handlePaidByChange(newPaidBy: number) {
    setPaidBy(newPaidBy);
    setExcludedIds((prev) => prev.filter((id) => id !== newPaidBy));
  }

  function toggleParticipant(memberId: number) {
    if (memberId === effectivePaidBy) return; // Payer is locked on
    setExcludedIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId],
    );
  }

  const parsedPaise = useMemo(() => parseRupeesToPaise(amount), [amount]);

  const previewShares = useMemo(() => {
    if (!parsedPaise || !effectivePaidBy) return [];
    return computeEqualSplitPreview(parsedPaise, effectivePaidBy, selectedIds);
  }, [parsedPaise, effectivePaidBy, selectedIds]);

  const memberNameMap = useMemo(
    () => new Map(members.map((m) => [m.id, m.name])),
    [members],
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || trimmedTitle.length > 100) {
      setError('Title must be between 1 and 100 characters');
      return;
    }
    if (!parsedPaise) {
      setError('Enter a valid positive amount with up to 2 decimal places');
      return;
    }
    if (!effectivePaidBy) {
      setError('Select who paid for this expense');
      return;
    }

    const participantsWithPayer = selectedIds.includes(effectivePaidBy)
      ? selectedIds
      : [...selectedIds, effectivePaidBy];

    setError(null);
    try {
      await onCreateExpense({
        title: trimmedTitle,
        amount: parsedPaise / 100,
        paidBy: effectivePaidBy,
        participantIds: participantsWithPayer,
        groupId,
      });
      setTitle('');
      setAmount('');
      setExcludedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create expense');
    }
  }

  const disabled = members.length === 0;

  return (
    <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
      <div className="flex items-center gap-2 mb-4">
        <PlusCircle className="w-4 h-4 text-indigo-600" />
        <h2 className="text-base font-semibold text-slate-900">Add Expense</h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="expense-title" className="block text-xs font-medium text-slate-700 mb-1">
            Title
          </label>
          <input
            id="expense-title"
            type="text"
            disabled={disabled}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder="e.g. Beach Shack Dinner"
            maxLength={100}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="expense-amount" className="block text-xs font-medium text-slate-700 mb-1">
              Amount (INR ₹)
            </label>
            <input
              id="expense-amount"
              type="text"
              inputMode="decimal"
              disabled={disabled}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (error) setError(null);
              }}
              placeholder="0.00"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
          </div>

          <div>
            <label htmlFor="expense-paid-by" className="block text-xs font-medium text-slate-700 mb-1">
              Paid by
            </label>
            <select
              id="expense-paid-by"
              disabled={disabled}
              value={effectivePaidBy}
              onChange={(e) => handlePaidByChange(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-700 mb-1.5">
            Split equally among ({selectedIds.length} selected)
          </span>
          {members.length === 0 ? (
            <p className="text-xs text-slate-500">Add members first to split expenses.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {members.map((m) => {
                const isPayer = m.id === effectivePaidBy;
                const checked = isPayer || selectedIds.includes(m.id);
                return (
                  <label
                    key={m.id}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm cursor-pointer transition-colors ${
                      checked
                        ? 'border-indigo-200 bg-indigo-50/50 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isPayer}
                        onChange={() => toggleParticipant(m.id)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-70"
                      />
                      <span className="font-medium">{m.name}</span>
                    </span>
                    {isPayer && (
                      <span className="text-[11px] font-medium bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded">
                        Payer
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {previewShares.length > 0 && (
          <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-3">
            <div className="text-xs font-medium text-slate-600 mb-2">Live Split Preview</div>
            <div className="space-y-1">
              {previewShares.map((s) => (
                <div key={s.memberId} className="flex items-center justify-between text-xs">
                  <span className="text-slate-700">{memberNameMap.get(s.memberId) ?? 'Member'}</span>
                  <span className="font-medium tabular-nums text-slate-900">
                    {formatPaiseINR(s.sharePaise)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="text-xs text-rose-600 font-medium bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={disabled || isSubmitting}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          {isSubmitting ? 'Saving Expense...' : 'Add Expense'}
        </button>
      </form>
    </section>
  );
}

