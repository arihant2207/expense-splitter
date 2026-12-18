import { Receipt, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Expense, Member } from '../api/types';
import { formatINR } from '../domain/splitPreview';
import { PanelSkeleton } from './Skeleton';

interface ExpensesListProps {
  expenses: Expense[];
  members: Member[];
  filterMemberId: number | undefined;
  onFilterChange: (memberId: number | undefined) => void;
  onDeleteExpense: (id: number) => Promise<void>;
  isLoading: boolean;
  deletingId: number | null;
}

export function ExpensesList({
  expenses,
  members,
  filterMemberId,
  onFilterChange,
  onDeleteExpense,
  isLoading,
  deletingId,
}: ExpensesListProps) {
  const [confirmId, setConfirmId] = useState<number | null>(null);

  return (
    <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Receipt className="w-4 h-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">Expenses</h2>
          <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
            {expenses.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="member-filter" className="text-xs font-medium text-slate-500">
            Filter:
          </label>
          <select
            id="member-filter"
            value={filterMemberId ?? ''}
            onChange={(e) =>
              onFilterChange(e.target.value ? Number(e.target.value) : undefined)
            }
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All members</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isLoading ? (
        <PanelSkeleton rows={4} />
      ) : expenses.length === 0 ? (
        <div className="text-center py-10 border border-dashed border-slate-200 rounded-lg">
          <p className="text-sm font-medium text-slate-600">No expenses recorded</p>
          <p className="text-xs text-slate-400 mt-1">
            {filterMemberId
              ? 'Try clearing the member filter or add a new expense.'
              : 'Add your first group expense using the form.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {expenses.map((expense) => {
            const isConfirming = confirmId === expense.id;
            const isDeleting = deletingId === expense.id;
            const formattedDate = new Date(expense.createdAt).toLocaleDateString(undefined, {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });

            return (
              <li key={expense.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3
                        title={expense.title}
                        className="text-sm font-semibold text-slate-900 truncate"
                      >
                        {expense.title}
                      </h3>
                      <span className="text-xs text-slate-400">{formattedDate}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Paid by <span className="font-medium text-slate-800">{expense.paidByName}</span>
                      {' · '}
                      Split among {expense.shares.length}{' '}
                      {expense.shares.length === 1 ? 'person' : 'people'}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {expense.shares.map((s) => (
                        <span
                          key={s.memberId}
                          className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700 tabular-nums"
                        >
                          <span>{s.memberName}:</span>
                          <span className="font-medium">{formatINR(s.share)}</span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="text-sm font-semibold text-slate-900 tabular-nums">
                      {formatINR(expense.amount)}
                    </span>

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={async () => {
                            await onDeleteExpense(expense.id);
                            setConfirmId(null);
                          }}
                          className="rounded bg-rose-600 px-2 py-1 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          {isDeleting ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          className="rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmId(expense.id)}
                        aria-label={`Delete ${expense.title}`}
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

