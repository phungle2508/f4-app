'use server';

import { revalidatePath } from 'next/cache';
import { initDb, getAllUsers, createPayment, updatePayment, getPaymentsByDateRange, cleanupOldRecords } from '@/lib/db';
import { parseReceiptFromUrl, parseReceiptFromBase64, fileToBase64, isValidUrl } from '@/lib/zai-ocr';
import { calculateBalances, getWeekRange, formatDate } from '@/lib/utils';
import type { PaymentFormData, Balance, PaymentWithPayer, User } from '@/types';

// Ensure database is initialized
let dbInitialized = false;
async function ensureDbInitialized() {
  if (!dbInitialized) {
    await initDb();
    dbInitialized = true;
  }
}

/**
 * Get all users (group members)
 */
export async function getUsers(): Promise<User[]> {
  await ensureDbInitialized();
  return getAllUsers();
}

/**
 * Get payments for the current week
 */
export async function getCurrentWeekPayments(): Promise<{
  payments: PaymentWithPayer[];
  users: User[];
  weekStart: string;
  weekEnd: string;
}> {
  await ensureDbInitialized();
  const users = await getAllUsers();
  const { startStr, endStr } = getWeekRange();
  const payments = await getPaymentsByDateRange(startStr, endStr);

  return {
    payments,
    users,
    weekStart: startStr,
    weekEnd: endStr,
  };
}

/**
 * Get payments for a specific week
 */
export async function getWeekPayments(weekStart: string, weekEnd: string): Promise<{
  payments: PaymentWithPayer[];
  users: User[];
}> {
  await ensureDbInitialized();
  const users = await getAllUsers();
  const payments = await getPaymentsByDateRange(weekStart, weekEnd);

  return { payments, users };
}

/**
 * Calculate balances for a date range
 */
export async function getWeeklyBalances(
  startDate: string,
  endDate: string
): Promise<Balance[]> {
  await ensureDbInitialized();
  const users = await getAllUsers();
  const payments = await getPaymentsByDateRange(startDate, endDate);
  return calculateBalances(payments, users);
}

/**
 * Calculate balances for the current week
 */
export async function getCurrentWeekBalances(): Promise<Balance[]> {
  const { startStr, endStr } = getWeekRange();
  return getWeeklyBalances(startStr, endStr);
}

/**
 * Add a new daily payment
 */
export async function addDailyPayment(data: PaymentFormData): Promise<{
  success: boolean;
  payment?: PaymentWithPayer;
  error?: string;
}> {
  await ensureDbInitialized();

  try {
    const payment = await createPayment(
      data.date,
      data.payerId,
      data.amount,
      data.receiptUrl
    );

    // Get the full payment with payer info
    const users = await getAllUsers();
    const payer = users.find(u => u.id === data.payerId);
    if (!payer) {
      return { success: false, error: 'User not found' };
    }

    const paymentWithPayer: PaymentWithPayer = {
      ...payment,
      payer,
    };

    // Revalidate the home page
    revalidatePath('/');

    return { success: true, payment: paymentWithPayer };
  } catch (error) {
    console.error('Error adding payment:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to add payment',
    };
  }
}

/**
 * Add a payment with OCR processing
 */
export async function addPaymentWithOCR(data: {
  date: string;
  payerId: number;
  receiptUrl?: string;
  receiptFile?: string; // base64
  manualAmount?: number;
}): Promise<{
  success: boolean;
  payment?: PaymentWithPayer;
  extractedAmount?: number;
  error?: string;
}> {
  await ensureDbInitialized();

  try {
    let amount: number | null = data.manualAmount ?? null;

    // If no manual amount provided, try OCR
    if (amount === null || amount <= 0) {
      if (data.receiptUrl && isValidUrl(data.receiptUrl)) {
        amount = await parseReceiptFromUrl(data.receiptUrl);
      } else if (data.receiptFile) {
        amount = await parseReceiptFromBase64(data.receiptFile);
      }

      if (!amount || amount <= 0) {
        return {
          success: false,
          error: 'Could not extract amount from receipt. Please enter manually.',
        };
      }
    }

    const payment = await createPayment(
      data.date,
      data.payerId,
      amount,
      data.receiptUrl || null
    );

    // Get the full payment with payer info
    const users = await getAllUsers();
    const payer = users.find(u => u.id === data.payerId);
    if (!payer) {
      return { success: false, error: 'User not found' };
    }

    const paymentWithPayer: PaymentWithPayer = {
      ...payment,
      payer,
    };

    revalidatePath('/');

    return {
      success: true,
      payment: paymentWithPayer,
      extractedAmount: amount,
    };
  } catch (error) {
    console.error('Error adding payment with OCR:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to add payment',
    };
  }
}

/**
 * Update an existing payment
 */
export async function updateDailyPayment(data: {
  id: number;
  amount: number;
  receiptUrl?: string;
}): Promise<{
  success: boolean;
  payment?: PaymentWithPayer;
  error?: string;
}> {
  await ensureDbInitialized();

  try {
    const payment = await updatePayment(
      data.id,
      data.amount,
      data.receiptUrl || null
    );

    if (!payment) {
      return { success: false, error: 'Payment not found' };
    }

    // Get the full payment with payer info
    const users = await getAllUsers();
    const payer = users.find(u => u.id === payment.payer_id);
    if (!payer) {
      return { success: false, error: 'User not found' };
    }

    const paymentWithPayer: PaymentWithPayer = {
      ...payment,
      payer,
    };

    revalidatePath('/');

    return { success: true, payment: paymentWithPayer };
  } catch (error) {
    console.error('Error updating payment:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update payment',
    };
  }
}

/**
 * Process a receipt image and extract the amount
 */
export async function processReceipt(source: {
  type: 'url' | 'base64';
  data: string;
}): Promise<{
  success: boolean;
  amount?: number;
  error?: string;
}> {
  try {
    let amount: number | null;

    if (source.type === 'url') {
      if (!isValidUrl(source.data)) {
        return { success: false, error: 'Invalid URL' };
      }
      amount = await parseReceiptFromUrl(source.data);
    } else {
      amount = await parseReceiptFromBase64(source.data);
    }

    if (!amount || amount <= 0) {
      return {
        success: false,
        error: 'Could not extract amount from receipt. Please enter manually.',
      };
    }

    return { success: true, amount };
  } catch (error) {
    console.error('Error processing receipt:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to process receipt',
    };
  }
}

/**
 * Cleanup old records (older than 3 weeks)
 * This should be called periodically
 */
export async function cleanupOldWeeklyRecords(): Promise<{
  success: boolean;
  deletedCount?: number;
  error?: string;
}> {
  await ensureDbInitialized();

  try {
    const deletedCount = await cleanupOldRecords();
    return { success: true, deletedCount };
  } catch (error) {
    console.error('Error cleaning up old records:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to cleanup',
    };
  }
}

/**
 * Navigate to a different week
 */
export async function navigateToWeek(direction: 'prev' | 'next', currentWeekStart: string): Promise<{
  weekStart: string;
  weekEnd: string;
}> {
  const currentDate = new Date(currentWeekStart);
  const newDate = new Date(currentDate);
  newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7));

  const weekRange = getWeekRange(newDate);
  return {
    weekStart: weekRange.startStr,
    weekEnd: weekRange.endStr,
  };
}

/**
 * Get today's date in YYYY-MM-DD format
 */
export async function getTodayDate(): Promise<string> {
  return formatDate(new Date());
}
