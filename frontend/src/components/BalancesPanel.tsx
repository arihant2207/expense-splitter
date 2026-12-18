import { Fragment } from 'react';
import { MemberBalance } from '../api/types';
import { formatINR } from '../domain/splitPreview';
import { Avatar } from './Avatar';
import { ListSkeleton } from './Skeleton';

interface BalancesPanelProps {
  balances: MemberBalance[];
  isLoading: boolean;
}

export function BalancesPanel({ balances, isLoading }: BalancesPanelProps) {
  const positiveSum = balances
    .filter((b) => b.net > 0)
    .reduce((sum, b) => sum + b.net, 0);
  const hasActivity = positiveSum > 0;

  return (
    <section aria-labelledby="balances-heading">
      <div className="flex items-center justify-between px-1 mb-2">
        <h2
          id="balances-heading"
          className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]"
        >
          Balances
        </h2>
      </div>

      {/* Single thin diverging summary bar above the grouped list */}
      {!isLoading && hasActivity && (
        <div className="mb-3 px-1" aria-hidden="true">
          <div className="h-1.5 w-full rounded-full bg-[#E5E5EA] overflow-hidden grid grid-cols-2">
            <div className="flex justify-end gap-0.5 pr-px">
              {balances
                .filter((b) => b.net < 0)
                .map((b) => (
                  <div
                    key={b.memberId}
                    className="h-full bg-[#FF3B30] first:rounded-l-full transition-all duration-200"
                    style={{ width: `${Math.round((Math.abs(b.net) / positiveSum) * 100)}%` }}
                  />
                ))}
            </div>
            <div className="flex justify-start gap-0.5 pl-px">
              {balances
                .filter((b) => b.net > 0)
                .map((b) => (
                  <div
                    key={b.memberId}
                    className="h-full bg-[#34C759] last:rounded-r-full transition-all duration-200"
                    style={{ width: `${Math.round((b.net / positiveSum) * 100)}%` }}
                  />
                ))}
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <ListSkeleton rows={3} />
      ) : balances.length === 0 ? (
        <div className="grouped-surface px-4 py-6 text-center text-sm text-[#6B7280]">
          No members in this group yet.
        </div>
      ) : (
        <div className="grouped-surface overflow-hidden">
          {balances.map((b, idx) => {
            const isPositive = b.net > 0;
            const isNegative = b.net < 0;

            return (
              <Fragment key={b.memberId}>
                {idx > 0 && <div className="h-px bg-[#E5E5EA] ml-[64px]" />}
                <div className="animate-item-in flex items-center justify-between gap-3 px-4 py-3.5 min-h-[60px]">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={b.name} size="sm" />
                    <div className="min-w-0">
                      <p className="text-[15px] font-medium text-[#1C1C1E] truncate">{b.name}</p>
                      <p className="text-xs text-[#6B7280] tabular-money truncate">
                        Paid {formatINR(b.paid)} · Share {formatINR(b.owed)}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-[15px] font-semibold tabular-money shrink-0 ${
                      isPositive
                        ? 'text-[#1F9D45]'
                        : isNegative
                          ? 'text-[#D92D20]'
                          : 'text-[#8E8E93]'
                    }`}
                  >
                    {isPositive
                      ? `+${formatINR(b.net)}`
                      : isNegative
                        ? `-${formatINR(Math.abs(b.net))}`
                        : 'Settled'}
                  </span>
                </div>
              </Fragment>
            );
          })}
        </div>
      )}
    </section>
  );
}
