import { Check, Loader2, Lock, X } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CreateExpensePayload, Member } from '../api/types';
import {
  computeEqualSplitPreview,
  formatPaiseINR,
  parseRupeesToPaise,
} from '../domain/splitPreview';
import { Avatar } from './Avatar';

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupId: number | undefined;
  members: Member[];
  onCreateExpense: (payload: CreateExpensePayload) => Promise<void>;
  isSubmitting: boolean;
}

export function AddExpenseModal({
  isOpen,
  onClose,
  groupId,
  members,
  onCreateExpense,
  isSubmitting,
}: AddExpenseModalProps) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState<number>(0);
  const [excludedIds, setExcludedIds] = useState<number[]>([]);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const amountInputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => {
      amountInputRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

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
    if (memberId === effectivePaidBy) return;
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

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    let hasError = false;
    setTitleError(null);
    setAmountError(null);
    setSubmitError(null);

    if (!parsedPaise) {
      setAmountError('Enter a valid positive amount (up to 2 decimals)');
      hasError = true;
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle || trimmedTitle.length > 100) {
      setTitleError('Description must be between 1 and 100 characters');
      hasError = true;
    }

    if (!effectivePaidBy) {
      setSubmitError('Add at least one member first');
      hasError = true;
    }

    if (hasError || !parsedPaise) return;

    const participantsWithPayer = selectedIds.includes(effectivePaidBy)
      ? selectedIds
      : [...selectedIds, effectivePaidBy];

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
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to create expense');
    }
  }

  const disabled = members.length === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/35 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-expense-title"
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-xl border border-black/5 overflow-hidden animate-sheet-up sm:animate-modal-in max-h-[92vh] flex flex-col"
      >
        {/* Mobile drag handle */}
        <div className="sm:hidden flex justify-center pt-3 pb-1" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-[#D1D1D6]" />
        </div>

        <div className="flex items-center justify-between px-5 pt-3 sm:pt-5 pb-3 border-b border-[#E5E5EA]">
          <h2 id="add-expense-title" className="text-base font-semibold text-[#1C1C1E]">
            Add expense
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] -mr-2 rounded-full text-[#8E8E93] hover:text-[#1C1C1E] hover:bg-[#F2F2F7] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto">
          {/* Huge centered amount input */}
          <div className="text-center pt-1">
            <label htmlFor="expense-amount" className="sr-only">
              Amount in rupees
            </label>
            <div className="inline-flex items-baseline justify-center gap-1 max-w-full">
              <span
                aria-hidden="true"
                className="text-3xl font-semibold text-[#8E8E93] select-none"
              >
                ₹
              </span>
              <input
                ref={amountInputRef}
                id="expense-amount"
                type="text"
                inputMode="decimal"
                disabled={disabled}
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (amountError) setAmountError(null);
                }}
                placeholder="0"
                style={{ width: `${Math.max((amount || '0').length + 1, 3)}ch` }}
                className="bg-transparent text-center text-[40px] leading-tight font-semibold text-[#1C1C1E] placeholder:text-[#C7C7CC] tabular-money focus:outline-none max-w-[260px]"
              />
            </div>
            {amountError && (
              <p role="alert" className="text-xs font-medium text-[#D92D20] mt-1">
                {amountError}
              </p>
            )}
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="expense-title"
              className="block text-xs font-semibold uppercase tracking-wide text-[#6B7280] mb-1.5"
            >
              Description
            </label>
            <input
              id="expense-title"
              type="text"
              disabled={disabled}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (titleError) setTitleError(null);
              }}
              placeholder="e.g. Beach Shack Dinner"
              maxLength={100}
              className="w-full min-h-[44px] rounded-xl border border-[#E5E5EA] bg-[#F2F2F7]/60 px-3.5 py-2 text-[15px] text-[#1C1C1E] placeholder:text-[#8E8E93] focus:bg-white focus:border-[#007AFF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20"
            />
            {titleError && (
              <p role="alert" className="text-xs font-medium text-[#D92D20] mt-1">
                {titleError}
              </p>
            )}
          </div>

          {/* Paid by */}
          <div>
            <label
              htmlFor="expense-paid-by"
              className="block text-xs font-semibold uppercase tracking-wide text-[#6B7280] mb-1.5"
            >
              Paid by
            </label>
            <select
              id="expense-paid-by"
              disabled={disabled}
              value={effectivePaidBy}
              onChange={(e) => handlePaidByChange(Number(e.target.value))}
              className="w-full min-h-[44px] rounded-xl border border-[#E5E5EA] bg-[#F2F2F7]/60 px-3.5 py-2 text-[15px] font-medium text-[#1C1C1E] focus:bg-white focus:border-[#007AFF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          {/* Split between */}
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-[#6B7280] mb-2">
              Split between ({selectedIds.length} selected)
            </span>
            {members.length === 0 ? (
              <p className="text-sm text-[#6B7280]">Add members first to split expenses.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {members.map((m) => {
                  const isPayer = m.id === effectivePaidBy;
                  const checked = isPayer || selectedIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={isPayer}
                      onClick={() => toggleParticipant(m.id)}
                      aria-pressed={checked}
                      className={`inline-flex items-center gap-2 min-h-[44px] rounded-full border pl-2 pr-3.5 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] ${
                        checked
                          ? 'border-[#007AFF]/40 bg-[#007AFF]/[0.08] text-[#1C1C1E]'
                          : 'border-[#E5E5EA] bg-white text-[#6B7280] hover:bg-[#F2F2F7]'
                      } ${isPayer ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      <Avatar name={m.name} size="xs" />
                      <span>{m.name}</span>
                      {isPayer ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#007AFF]">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          Payer
                        </span>
                      ) : (
                        checked && <Check className="w-4 h-4 text-[#007AFF]" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Live share preview */}
          {previewShares.length > 0 && (
            <div className="animate-item-in rounded-xl bg-[#F2F2F7] px-4 py-3 text-sm text-[#1C1C1E]">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6B7280] mb-1">
                Live split preview
              </p>
              <p className="font-medium tabular-money">
                Each pays{' '}
                {previewShares
                  .map((s) => `${memberNameMap.get(s.memberId) ?? ''} ${formatPaiseINR(s.sharePaise)}`)
                  .join(' / ')}
              </p>
            </div>
          )}

          {submitError && (
            <p
              role="alert"
              className="text-xs font-medium text-[#D92D20] bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5"
            >
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={disabled || isSubmitting}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#007AFF] hover:bg-[#0066D6] px-5 py-3 text-[15px] font-semibold text-white shadow-sm disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] focus-visible:ring-offset-2"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>{isSubmitting ? 'Saving expense...' : 'Save expense'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

