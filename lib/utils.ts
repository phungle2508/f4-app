import type { PaymentWithPayer, User, Balance } from '@/types';
import { formatCurrency } from './db';

/**
 * Calculate weekly balances for all users
 *
 * Rules:
 * - Total bill is split evenly among all group members
 * - Negative balance = money to receive (overpaid)
 * - Positive balance = money to pay (underpaid)
 *
 * @param payments - Payments for the period
 * @param users - All group members
 * @returns Array of balances for each user
 */
export function calculateBalances(
  payments: PaymentWithPayer[],
  users: User[]
): Balance[] {
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const perPersonShare = users.length > 0 ? Math.floor(totalPaid / users.length) : 0;

  return users.map(user => {
    const paid = payments
      .filter(p => p.payer_id === user.id)
      .reduce((sum, p) => sum + p.amount, 0);

    // Negative = money to receive (overpaid)
    // Positive = money to pay (underpaid)
    const balance = perPersonShare - paid;

    return { user, balance };
  });
}

/**
 * Get the week range for a given date (Monday to Sunday)
 */
export function getWeekRange(date: Date = new Date()): {
  start: Date;
  end: Date;
  startStr: string;
  endStr: string;
} {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust to Monday
  const monday = new Date(d);
  monday.setDate(diff);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  return {
    start: monday,
    end: sunday,
    startStr: formatDate(monday),
    endStr: formatDate(sunday),
  };
}

/**
 * Format a date as YYYY-MM-DD
 */
export function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Format a date as Vietnamese format "Thứ Hai, 1 Tháng 1"
 */
export function formatDisplayDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

/**
 * Get all days in a week with their payment info
 */
export function getWeekDays(
  weekStart: Date,
  payments: PaymentWithPayer[]
): Array<{
  date: string;
  dateObj: Date;
  dayName: string;
  dayNumber: number;
  payment: PaymentWithPayer | null;
}> {
  const days = [];
  // Vietnamese day names (short form)
  const dayNames = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

  for (let i = 0; i < 7; i++) {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + i);
    const dateStr = formatDate(date);

    const payment = payments.find(p => p.date === dateStr) || null;

    days.push({
      date: dateStr,
      dateObj: date,
      dayName: dayNames[i],
      dayNumber: date.getDate(),
      payment,
    });
  }

  return days;
}

/**
 * Check if a date is today
 */
export function isToday(date: Date | string): boolean {
  const d = typeof date === 'string' ? new Date(date) : date;
  const today = new Date();
  return (
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
  );
}

/**
 * Navigate to previous/next week
 */
export function navigateWeek(currentDate: Date, direction: 'prev' | 'next'): Date {
  const newDate = new Date(currentDate);
  newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7));
  return newDate;
}

/**
 * Format balance for display with color information (VND)
 */
export function formatBalance(balance: number): {
  text: string;
  colorClass: string;
  bgColorClass: string;
  description: string;
} {
  if (balance === 0) {
    return {
      text: 'Đã thanh toán',
      colorClass: 'text-gray-600 dark:text-gray-400',
      bgColorClass: 'bg-gray-100 dark:bg-gray-800',
      description: 'Đã cân bằng',
    };
  }

  // VND doesn't use decimals, and balance is in cents so divide by 100
  const amount = Math.abs(balance) / 100;

  if (balance < 0) {
    // Negative = money to receive (overpaid)
    return {
      text: `+ ${amount.toLocaleString('vi-VN')} ₫`,
      colorClass: 'text-green-600 dark:text-green-400',
      bgColorClass: 'bg-green-50 dark:bg-green-900/20',
      description: 'được nhận',
    };
  }

  // Positive = money to pay (underpaid)
  return {
    text: `- ${amount.toLocaleString('vi-VN')} ₫`,
    colorClass: 'text-red-600 dark:text-red-400',
    bgColorClass: 'bg-red-50 dark:bg-red-900/20',
    description: 'cần trả',
  };
}

/**
 * Get week range text for display (Vietnamese format)
 */
export function getWeekRangeText(weekStart: Date, weekEnd: Date): string {
  const options: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
  };

  const start = weekStart.toLocaleDateString('vi-VN', options);
  const end = weekEnd.toLocaleDateString('vi-VN', options);

  // Add year if different year
  const yearOptions: Intl.DateTimeFormatOptions = { year: 'numeric' };
  const year = weekStart.getFullYear() !== new Date().getFullYear()
    ? ` ${weekStart.toLocaleDateString('vi-VN', yearOptions)}`
    : '';

  return `${start} - ${end}${year}`;
}

/**
 * Sort users by balance for display
 */
export function sortBalances(balances: Balance[]): Balance[] {
  return [...balances].sort((a, b) => {
    // Non-zero balances first
    if (a.balance === 0 && b.balance !== 0) return 1;
    if (a.balance !== 0 && b.balance === 0) return -1;
    // Then by absolute amount (largest first)
    return Math.abs(b.balance) - Math.abs(a.balance);
  });
}

/**
 * Validate payment form data
 */
export function validatePaymentForm(data: {
  date: string;
  payerId: number;
  amount: string;
}): { valid: boolean; error?: string } {
  if (!data.date) {
    return { valid: false, error: 'Date is required' };
  }

  if (!data.payerId || data.payerId <= 0) {
    return { valid: false, error: 'Please select who paid' };
  }

  const amount = parseFloat(data.amount);
  if (isNaN(amount) || amount <= 0) {
    return { valid: false, error: 'Please enter a valid amount' };
  }

  if (amount > 100000) { // $1000 limit
    return { valid: false, error: 'Amount seems too high' };
  }

  return { valid: true };
}

/**
 * Truncate text with ellipsis
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}
