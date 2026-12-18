import { ArrowRight } from 'lucide-react';
import { Fragment } from 'react';
import { Settlement } from '../api/types';
import { formatINR } from '../domain/splitPreview';
import { Avatar } from './Avatar';
import { SettledIllustration } from './EmptyIllustrations';
import { ListSkeleton } from './Skeleton';

interface SettleUpPanelProps {
  settlements: Settlement[];
  isLoading: boolean;
}

export function SettleUpPanel({ settlements, isLoading }: SettleUpPanelProps) {
  return (
    <section aria-labelledby="settle-up-heading">
      <div className="flex items-center justify-between px-1 mb-2">
        <h2
          id="settle-up-heading"
          className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]"
        >
          Settle Up
        </h2>
        {settlements.length > 0 && (
          <span className="text-xs font-medium text-[#8E8E93] tabular-money">
            {settlements.length} {settlements.length === 1 ? 'transfer' : 'transfers'}
          </span>
        )}
      </div>

      {isLoading ? (
        <ListSkeleton rows={2} />
      ) : settlements.length === 0 ? (
        <div className="grouped-surface px-4 py-6 text-center">
          <SettledIllustration />
          <p className="text-[15px] font-medium text-[#1C1C1E] mt-2.5">All settled up</p>
          <p className="text-xs text-[#6B7280] mt-0.5">No transfers needed right now.</p>
        </div>
      ) : (
        <div className="grouped-surface overflow-hidden">
          {settlements.map((s, idx) => (
            <Fragment key={`${s.from}-${s.to}-${idx}`}>
              {idx > 0 && <div className="h-px bg-[#E5E5EA] ml-4" />}
              <div className="animate-item-in flex items-center justify-between gap-3 px-4 py-3.5 min-h-[56px]">
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar name={s.fromName} size="xs" />
                  <span className="text-[15px] font-medium text-[#1C1C1E] truncate">
                    {s.fromName}
                  </span>
                  <ArrowRight
                    className="w-4 h-4 text-[#8E8E93] shrink-0"
                    aria-label="pays"
                  />
                  <Avatar name={s.toName} size="xs" />
                  <span className="text-[15px] font-medium text-[#1C1C1E] truncate">
                    {s.toName}
                  </span>
                </div>
                <span className="text-[15px] font-semibold text-[#1F9D45] tabular-money shrink-0">
                  {formatINR(s.amount)}
                </span>
              </div>
            </Fragment>
          ))}
        </div>
      )}
    </section>
  );
}

