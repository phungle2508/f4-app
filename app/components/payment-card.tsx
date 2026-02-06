'use client';

import type { PaymentWithPayer } from '@/types';
import { formatCurrency } from '@/lib/db';
import { isToday, formatDisplayDate } from '@/lib/utils';

interface PaymentCardProps {
  date: string;
  dayName: string;
  dayNumber: number;
  payment: PaymentWithPayer | null;
  onClick: () => void;
}

export function PaymentCard({ date, dayName, dayNumber, payment, onClick }: PaymentCardProps) {
  const dateObj = new Date(date);
  const hasPayment = payment !== null;
  const isTodayDate = isToday(dateObj);

  return (
    <button
      onClick={onClick}
      className={`
        flex-shrink-0 w-20 sm:w-24 rounded-2xl border p-3 text-left transition-all
        ${
          isTodayDate
            ? 'border-blue-400 bg-blue-50 dark:border-blue-500 dark:bg-blue-900/20'
            : hasPayment
            ? 'border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-800'
            : 'border-dashed border-zinc-300 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800/50'
        }
        hover:border-blue-400 hover:shadow-md dark:hover:border-blue-500
      `}
    >
      <div className="mb-2">
        <div className={`text-xs font-medium uppercase ${
          isTodayDate ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-500 dark:text-zinc-400'
        }`}>
          {dayName}
        </div>
        <div className={`text-xl font-bold ${
          isTodayDate ? 'text-blue-700 dark:text-blue-300' : 'text-zinc-900 dark:text-zinc-100'
        }`}>
          {dayNumber}
        </div>
      </div>

      {hasPayment ? (
        <div className="space-y-1">
          <div className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-300">
            {payment.payer.name}
          </div>
          <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {formatCurrency(payment.amount)} ₫
          </div>
        </div>
      ) : (
        <div className="flex h-10 items-center justify-center">
          <span className="text-xs text-zinc-400 dark:text-zinc-500">+</span>
        </div>
      )}
    </button>
  );
}
