import {
  Car,
  ChevronDown,
  Coffee,
  Home,
  Plane,
  Receipt,
  ShoppingBag,
  Trash2,
  Utensils,
} from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { Expense, Member } from '../api/types';
import { formatINR } from '../domain/splitPreview';
import { Avatar } from './Avatar';
import { EmptyExpensesIllustration } from './EmptyIllustrations';
import { ListSkeleton } from './Skeleton';

interface ExpensesListProps {
  expenses: Expense[];
  members: Member[];
  filterMemberId: number | undefined;
  onFilterChange: (memberId: number | undefined) => void;
  onDeleteExpense: (id: number) => Promise<void>;
  isLoading: boolean;
  deletingId: number | null;
}

function getCategoryStyle(title: string) {
  const lower = title.toLowerCase();
  if (/(dinner|lunch|breakfast|food|meal|shack|pizza|burger)/.test(lower)) {
    return { Icon: Utensils, tileClass: 'bg-orange-100/80 text-orange-700' };
  }
  if (/(coffee|tea|cafe|drink|bar)/.test(lower)) {
    return { Icon: Coffee, tileClass: 'bg-amber-100/80 text-amber-800' };
  }
  if (/(scooter|cab|taxi|uber|ola|fuel|petrol|car|bus)/.test(lower)) {
    return { Icon: Car, tileClass: 'bg-sky-100/80 text-sky-700' };
  }
  if (/(villa|hotel|stay|room|airbnb|rent|hostel)/.test(lower)) {
    return { Icon: Home, tileClass: 'bg-emerald-100/80 text-emerald-700' };
  }
  if (/(flight|ticket|train|airport)/.test(lower)) {
    return { Icon: Plane, tileClass: 'bg-cyan-100/80 text-cyan-700' };
  }
  if (/(grocer|mart|shop|water|snack)/.test(lower)) {
    return { Icon: ShoppingBag, tileClass: 'bg-rose-100/80 text-rose-700' };
  }
  return { Icon: Receipt, tileClass: 'bg-slate-100 text-slate-700' };
}

function getDateGroupLabel(isoDate: string): string {
  const date = new Date(isoDate);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfTarget.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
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
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const groupedExpenses = useMemo(() => {
    const groups: Array<{ label: string; items: Expense[] }> = [];
    for (const exp of expenses) {
      const label = getDateGroupLabel(exp.createdAt);
      const last = groups[groups.length - 1];
      if (last && last.label === label) {
        last.items.push(exp);
      } else {
        groups.push({ label, items: [exp] });
      }
    }
    return groups;
  }, [expenses]);

  return (
    <section aria-labelledby="expenses-heading">
      <div className="flex items-center justify-between gap-3 px-1 mb-2">
        <div className="flex items-center gap-2">
          <h2
            id="expenses-heading"
            className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]"
          >
            Expenses
          </h2>
          <span className="text-xs font-medium text-[#8E8E93] tabular-money">
            ({expenses.length})
          </span>
        </div>

        <div className="relative">
          <label htmlFor="member-filter" className="sr-only">
            Filter expenses by member
          </label>
          <select
            id="member-filter"
            value={filterMemberId ?? ''}
            onChange={(e) =>
              onFilterChange(e.target.value ? Number(e.target.value) : undefined)
            }
            className="appearance-none min-h-[36px] rounded-full border border-black/10 bg-white pl-3 pr-7 py-1 text-xs font-medium text-[#1C1C1E] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
          >
            <option value="">All members</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <ChevronDown
            className="w-3.5 h-3.5 text-[#8E8E93] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
        </div>
      </div>

      {isLoading ? (
        <ListSkeleton rows={4} />
      ) : expenses.length === 0 ? (
        <div className="grouped-surface px-4 py-10 text-center">
          <EmptyExpensesIllustration />
          <p className="text-[15px] font-medium text-[#1C1C1E] mt-3">No expenses yet</p>
          <p className="text-xs text-[#6B7280] mt-1">
            {filterMemberId
              ? 'No expenses match this member filter.'
              : 'Tap "+ Add expense" above to record the first one.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedExpenses.map((group) => (
            <div key={group.label}>
              <p className="text-xs font-medium text-[#8E8E93] px-1 mb-1.5">{group.label}</p>
              <div className="grouped-surface overflow-hidden">
                {group.items.map((expense, idx) => {
                  const { Icon, tileClass } = getCategoryStyle(expense.title);
                  const isConfirming = confirmId === expense.id;
                  const isExpanded = expandedId === expense.id;
                  const isDeleting = deletingId === expense.id;
                  const fullLocalDate = new Date(expense.createdAt).toLocaleString();
                  const visibleShares = expense.shares.slice(0, 4);
                  const extraCount = expense.shares.length - visibleShares.length;

                  return (
                    <Fragment key={expense.id}>
                      {idx > 0 && <div className="h-px bg-[#E5E5EA] ml-[64px]" />}
                      <div className="animate-item-in group px-4 py-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : expense.id)}
                            aria-expanded={isExpanded}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] rounded-lg"
                          >
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tileClass}`}
                            >
                              <Icon className="w-4 h-4" aria-hidden="true" />
                            </div>

                            <div className="min-w-0 flex-1">
                              <p
                                title={expense.title}
                                className="text-[15px] font-medium text-[#1C1C1E] truncate"
                              >
                                {expense.title}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                <span
                                  title={fullLocalDate}
                                  className="text-xs text-[#6B7280] truncate"
                                >
                                  Paid by {expense.paidByName} · split with {expense.shares.length}
                                </span>
                                <div className="flex items-center -space-x-1.5" aria-hidden="true">
                                  {visibleShares.map((s) => (
                                    <Avatar
                                      key={s.memberId}
                                      name={s.memberName}
                                      size="xs"
                                      className="ring-2 ring-white w-5 h-5"
                                    />
                                  ))}
                                  {extraCount > 0 && (
                                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#E5E5EA] text-xs font-medium text-[#1C1C1E] ring-2 ring-white">
                                      +{extraCount}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[15px] font-semibold text-[#1C1C1E] tabular-money">
                              {formatINR(expense.amount)}
                            </span>

                            {isConfirming ? (
                              <div
                                role="dialog"
                                aria-modal="true"
                                aria-label={`Confirm delete ${expense.title}`}
                                className="flex items-center gap-1.5 ml-1"
                              >
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={async () => {
                                    await onDeleteExpense(expense.id);
                                    setConfirmId(null);
                                  }}
                                  className="min-h-[36px] rounded-full bg-[#D92D20] px-3 py-1 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                                >
                                  {isDeleting ? 'Deleting...' : 'Delete'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmId(null)}
                                  className="min-h-[36px] rounded-full bg-[#F2F2F7] px-2.5 py-1 text-xs font-medium text-[#6B7280] hover:bg-[#E5E5EA]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmId(expense.id)}
                                aria-label={`Delete ${expense.title}`}
                                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -mr-2 rounded-full text-[#8E8E93] hover:text-[#D92D20] hover:bg-red-50 transition-all sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-2.5 ml-[52px] rounded-xl bg-[#F2F2F7]/80 px-3 py-2 text-xs text-[#6B7280] space-y-1 animate-item-in">
                            <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-money">
                              {expense.shares.map((s) => (
                                <span key={s.memberId}>
                                  <span className="font-medium text-[#1C1C1E]">{s.memberName}:</span>{' '}
                                  {formatINR(s.share)}
                                </span>
                              ))}
                            </div>
                            <p className="text-[#8E8E93]">{fullLocalDate}</p>
                          </div>
                        )}
                      </div>
                    </Fragment>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
