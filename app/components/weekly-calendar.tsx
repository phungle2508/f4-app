'use client';

import type { PaymentWithPayer } from '@/types';
import { PaymentCard } from './payment-card';
import { getWeekRangeText } from '@/lib/utils';

interface WeeklyCalendarProps {
  weekDays: Array<{
    date: string;
    dateObj: Date;
    dayName: string;
    dayNumber: number;
    payment: PaymentWithPayer | null;
  }>;
  weekStart: Date;
  weekEnd: Date;
  onDayClick: (date: string) => void;
}

export function WeeklyCalendar({ weekDays, weekStart, weekEnd, onDayClick }: WeeklyCalendarProps) {
  return (
    <div className="w-full">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          {getWeekRangeText(weekStart, weekEnd)}
        </h2>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-zinc-300 dark:scrollbar-thumb-zinc-700">
        {weekDays.map((day) => (
          <PaymentCard
            key={day.date}
            date={day.date}
            dayName={day.dayName}
            dayNumber={day.dayNumber}
            payment={day.payment}
            onClick={() => onDayClick(day.date)}
          />
        ))}
      </div>
    </div>
  );
}
