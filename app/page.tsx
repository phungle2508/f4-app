'use client';

import { useState, useEffect } from 'react';
import { WeeklyCalendar } from './components/weekly-calendar';
import { BalanceSummary } from './components/balance-summary';
import { AddPaymentModal } from './components/add-payment-modal';
import {
  getCurrentWeekPayments,
  getWeekPayments,
  getWeeklyBalances,
  addDailyPayment,
  updateDailyPayment,
  navigateToWeek,
} from './actions';
import { getWeekDays, getWeekRange } from '@/lib/utils';
import type { User, PaymentWithPayer } from '@/types';

export default function Home() {
  const [users, setUsers] = useState<User[]>([]);
  const [payments, setPayments] = useState<PaymentWithPayer[]>([]);
  const [balances, setBalances] = useState<Array<{ user: User; balance: number }>>([]);
  const [weekStart, setWeekStart] = useState(new Date());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedPayment, setSelectedPayment] = useState<PaymentWithPayer | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isNavigating, setIsNavigating] = useState(false);

  // Load initial data
  useEffect(() => {
    loadWeekData(new Date());
  }, []);

  const loadWeekData = async (date: Date) => {
    setIsLoading(true);
    try {
      const { payments: newPayments, users: newUsers } = await getCurrentWeekPayments();
      setUsers(newUsers);
      setPayments(newPayments);
      setWeekStart(date);

      // Calculate balances
      const weekRange = getWeekRange(date);
      const calculatedBalances = await getWeeklyBalances(weekRange.startStr, weekRange.endStr);
      setBalances(calculatedBalances);
    } catch (error) {
      console.error('Error loading week data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleWeekNavigation = async (direction: 'prev' | 'next') => {
    setIsNavigating(true);
    try {
      const weekRange = getWeekRange(weekStart);
      const result = await navigateToWeek(direction, weekRange.startStr);

      // Load new week data
      const { payments: newPayments } = await getWeekPayments(
        result.weekStart,
        result.weekEnd
      );
      setPayments(newPayments);
      setWeekStart(new Date(result.weekStart));

      // Recalculate balances
      const calculatedBalances = await getWeeklyBalances(
        result.weekStart,
        result.weekEnd
      );
      setBalances(calculatedBalances);
    } catch (error) {
      console.error('Error navigating week:', error);
    } finally {
      setIsNavigating(false);
    }
  };

  const handleDayClick = (date: string) => {
    const payment = payments.find((p) => p.date === date) || null;
    setSelectedDate(date);
    setSelectedPayment(payment);
    setIsModalOpen(true);
  };

  const handleSavePayment = async (data: {
    date: string;
    payerId: number;
    amount: number;
    receiptUrl: string | null;
  }) => {
    if (selectedPayment) {
      // Update existing payment
      const result = await updateDailyPayment({
        id: selectedPayment.id,
        amount: data.amount,
        receiptUrl: data.receiptUrl || undefined,
      });

      if (!result.success) {
        throw new Error(result.error || 'Failed to update payment');
      }

      // Update local state
      setPayments((prev) =>
        prev.map((p) =>
          p.id === selectedPayment.id
            ? { ...result.payment!, payer: { ...result.payment!.payer } }
            : p
        )
      );
    } else {
      // Add new payment
      const result = await addDailyPayment(data);

      if (!result.success) {
        throw new Error(result.error || 'Failed to add payment');
      }

      // Update local state
      setPayments((prev) => [...prev, result.payment!]);
    }

    // Recalculate balances
    const weekRange = getWeekRange(weekStart);
    const calculatedBalances = await getWeeklyBalances(
      weekRange.startStr,
      weekRange.endStr
    );
    setBalances(calculatedBalances);
  };

  const handleAddNew = () => {
    const today = new Date().toISOString().split('T')[0];
    const existingPayment = payments.find((p) => p.date === today);
    setSelectedDate(today);
    setSelectedPayment(existingPayment || null);
    setIsModalOpen(true);
  };

  const weekRange = getWeekRange(weekStart);
  const weekDays = getWeekDays(weekRange.start, payments);

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-6 dark:bg-black sm:px-6">
      <div className="mx-auto max-w-lg">
        {/* Header */}
        <header className="mb-6">
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
            Chi tiêu cà phê
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Theo dõi chi tiêu cà phê hàng ngày với bạn bè
          </p>
        </header>

        {/* Week Navigation */}
        <div className="mb-4 flex items-center justify-between gap-2">
          <button
            onClick={() => handleWeekNavigation('prev')}
            disabled={isNavigating || isLoading}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-400 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:disabled:bg-zinc-900"
          >
            Tuần trước
          </button>

          <button
            onClick={() => loadWeekData(new Date())}
            disabled={isNavigating || isLoading}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-400 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:disabled:bg-zinc-900"
          >
            Tuần này
          </button>

          <button
            onClick={() => handleWeekNavigation('next')}
            disabled={isNavigating || isLoading}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-400 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:disabled:bg-zinc-900"
          >
            Tuần sau
          </button>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="flex min-h-[300px] items-center justify-center">
            <div className="flex items-center gap-2 text-zinc-500">
              <svg className="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              Loading...
            </div>
          </div>
        ) : (
          <>
            {/* Weekly Calendar */}
            <div className="mb-6">
              <WeeklyCalendar
                weekDays={weekDays}
                weekStart={weekRange.start}
                weekEnd={weekRange.end}
                onDayClick={handleDayClick}
              />
            </div>

            {/* Balance Summary */}
            <div className="mb-6">
              <BalanceSummary balances={balances} />
            </div>

            {/* Add Payment Button */}
            <button
              onClick={handleAddNew}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-blue-600 px-6 py-3 font-medium text-white shadow-lg transition-colors hover:bg-blue-700 active:scale-95 dark:bg-blue-600 dark:hover:bg-blue-700"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Thêm thanh toán
            </button>
          </>
        )}

        {/* Add/Edit Payment Modal */}
        <AddPaymentModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedDate(null);
            setSelectedPayment(null);
          }}
          users={users}
          existingPayment={selectedPayment}
          selectedDate={selectedDate}
          onSave={handleSavePayment}
        />
      </div>
    </div>
  );
}
