import { ArrowRight, CheckCircle, Scale } from 'lucide-react';
import { BalancesResponse } from '../api/types';
import { formatINR } from '../domain/splitPreview';
import { PanelSkeleton } from './Skeleton';

interface BalancesPanelProps {
  data: BalancesResponse | undefined;
  isLoading: boolean;
}

export function BalancesPanel({ data, isLoading }: BalancesPanelProps) {
  return (
    <div className="space-y-5">
      <section className="bg-gradient-to-br from-indigo-600 to-indigo-700 rounded-xl shadow-sm p-5 text-white">
        <p className="text-xs font-medium uppercase tracking-wider text-indigo-100">
          Total Group Expenses
        </p>
        <p className="text-2xl sm:text-3xl font-bold mt-1 tabular-nums">
          {isLoading ? '...' : formatINR(data?.totalExpenses ?? 0)}
        </p>
      </section>

      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center gap-2 mb-4">
          <Scale className="w-4 h-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">Member Balances</h2>
        </div>

        {isLoading ? (
          <PanelSkeleton rows={3} />
        ) : !data || data.balances.length === 0 ? (
          <p className="text-sm text-slate-500">No members in this group yet.</p>
        ) : (
          <div className="space-y-2.5">
            {data.balances.map((b) => {
              const isPositive = b.net > 0;
              const isNegative = b.net < 0;
              return (
                <div
                  key={b.memberId}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{b.name}</p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Paid {formatINR(b.paid)} · Owes {formatINR(b.owed)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-block text-sm font-semibold tabular-nums ${
                        isPositive
                          ? 'text-emerald-600'
                          : isNegative
                            ? 'text-rose-600'
                            : 'text-slate-500'
                      }`}
                    >
                      {isPositive ? `+${formatINR(b.net)}` : formatINR(b.net)}
                    </span>
                    <p className="text-[11px] text-slate-400">
                      {isPositive ? 'gets back' : isNegative ? 'owes' : 'settled'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center gap-2 mb-4">
          <CheckCircle className="w-4 h-4 text-emerald-600" />
          <h2 className="text-base font-semibold text-slate-900">Settle Up</h2>
        </div>

        {isLoading ? (
          <PanelSkeleton rows={2} />
        ) : !data || data.settlements.length === 0 ? (
          <p className="text-sm text-slate-500">All balances are settled.</p>
        ) : (
          <ul className="space-y-2.5">
            {data.settlements.map((s, idx) => (
              <li
                key={`${s.from}-${s.to}-${idx}`}
                className="flex items-center justify-between rounded-lg border border-emerald-200/70 bg-emerald-50/50 px-3.5 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2 font-medium text-slate-800">
                  <span>{s.fromName}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{s.toName}</span>
                </div>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  {formatINR(s.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

