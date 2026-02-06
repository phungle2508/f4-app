'use client';

import type { Balance } from '@/types';
import { formatBalance, sortBalances } from '@/lib/utils';

interface BalanceSummaryProps {
  balances: Balance[];
}

export function BalanceSummary({ balances }: BalanceSummaryProps) {
  const sortedBalances = sortBalances(balances);
  const hasNonZero = balances.some(b => b.balance !== 0);

  return (
    <div className="w-full rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
        Tổng kết tuần
      </h2>

      {!hasNonZero ? (
        <p className="text-center text-zinc-500 dark:text-zinc-400 py-4">
          Chưa có thanh toán trong tuần này
        </p>
      ) : (
        <div className="space-y-2">
          {sortedBalances.map(({ user, balance }) => {
            const formatted = formatBalance(balance);
            const isSettled = balance === 0;

            return (
              <div
                key={user.id}
                className={`flex items-center justify-between rounded-xl px-4 py-3 transition-colors ${
                  isSettled ? 'bg-zinc-100 dark:bg-zinc-800' : formatted.bgColorClass
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                    isSettled
                      ? 'bg-zinc-200 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-400'
                      : formatted.bgColorClass.replace('/20', '').replace('bg-', 'bg-opacity-20 ')
                  }`}>
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className={`font-medium ${
                    isSettled
                      ? 'text-zinc-600 dark:text-zinc-400'
                      : 'text-zinc-900 dark:text-zinc-100'
                  }`}>
                    {user.name}
                  </span>
                </div>

                <div className="text-right">
                  <div className={`text-lg font-semibold ${formatted.colorClass}`}>
                    {formatted.text}
                  </div>
                  {!isSettled && (
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {formatted.description}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasNonZero && (
        <div className="mt-4 pt-4 border-t border-zinc-200 dark:border-zinc-700">
          <p className="text-xs text-center text-zinc-500 dark:text-zinc-400">
            Âm = tiền được nhận • Dương = tiền cần trả
          </p>
        </div>
      )}
    </div>
  );
}
