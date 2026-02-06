'use client';

import { useState, useEffect } from 'react';
import type { User, PaymentWithPayer } from '@/types';
import { ReceiptUpload } from './receipt-upload';
import { formatCurrency } from '@/lib/db';
import { processReceipt } from '../actions';

interface AddPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  existingPayment: PaymentWithPayer | null;
  selectedDate: string | null;
  onSave: (data: {
    date: string;
    payerId: number;
    amount: number;
    receiptUrl: string | null;
  }) => Promise<void>;
}

export function AddPaymentModal({
  isOpen,
  onClose,
  users,
  existingPayment,
  selectedDate,
  onSave,
}: AddPaymentModalProps) {
  const [date, setDate] = useState('');
  const [payerId, setPayerId] = useState<number>(0);
  const [amount, setAmount] = useState('');
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);

  // Reset form when modal opens or existing payment changes
  useEffect(() => {
    if (isOpen) {
      if (existingPayment) {
        setDate(existingPayment.date);
        setPayerId(existingPayment.payer_id);
        setAmount(formatCurrency(existingPayment.amount));
        setReceiptUrl(existingPayment.receipt_url);
      } else {
        // Use selectedDate from clicked day, or today if none selected
        setDate(selectedDate || new Date().toISOString().split('T')[0]);
        setPayerId(users[0]?.id || 0);
        setAmount('');
        setReceiptUrl(null);
      }
      setOcrError(null);
    }
  }, [isOpen, existingPayment, selectedDate, users]);

  if (!isOpen) return null;

  const handleReceiptProcessed = async (
    extractedAmount: number,
    source: { type: 'url' | 'base64'; data: string }
  ) => {
    setIsProcessing(true);
    setOcrError(null);

    try {
      const result = await processReceipt(source);

      if (result.success && result.amount) {
        setAmount(formatCurrency(result.amount));
        if (source.type === 'url') {
          setReceiptUrl(source.data);
        }
        setOcrError(null);
      } else {
        setOcrError(result.error || 'Failed to process receipt');
      }
    } catch (error) {
      setOcrError('Failed to process receipt');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!payerId || !amount) {
      setOcrError('Please fill in all required fields');
      return;
    }

    // VND uses whole numbers, multiply by 100 for storage (cents)
    const amountInCents = Math.round(parseFloat(amount) * 100);
    if (isNaN(amountInCents) || amountInCents <= 0) {
      setOcrError('Vui lòng nhập số tiền hợp lệ');
      return;
    }

    setIsLoading(true);
    try {
      await onSave({
        date,
        payerId,
        amount: amountInCents,
        receiptUrl,
      });
      onClose();
    } catch (error) {
      setOcrError(error instanceof Error ? error.message : 'Failed to save payment');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            {existingPayment ? 'Chỉnh sửa' : 'Thêm thanh toán'}
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            disabled={isLoading}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Date */}
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Ngày
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              disabled={isLoading}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
          </div>

          {/* Who Paid */}
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Ai thanh toán?
            </label>
            <select
              value={payerId}
              onChange={(e) => setPayerId(parseInt(e.target.value))}
              required
              disabled={isLoading}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              <option value="">Chọn người...</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
          </div>

          {/* Amount */}
          <div>
            <label className="mb-1 block text-sm font-medium text-zinc-700 dark:text-zinc-300">
              Số tiền (₫)
            </label>
            <div className="relative">
              <input
                type="number"
                step="1"
                min="0"
                placeholder="15.000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                disabled={isLoading}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500">₫</span>
            </div>
          </div>

          {/* Receipt Upload - only for new payments */}
          {!existingPayment && (
            <div>
              <ReceiptUpload
                onReceiptProcessed={handleReceiptProcessed}
                isLoading={isProcessing}
                setIsLoading={setIsProcessing}
              />
            </div>
          )}

          {/* Error Message */}
          {ocrError && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
              {ocrError}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="flex-1 rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:bg-zinc-100 disabled:text-zinc-400 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:disabled:bg-zinc-900"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isLoading || isProcessing}
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:bg-zinc-300 disabled:text-zinc-500 dark:bg-blue-600 dark:hover:bg-blue-700 dark:disabled:bg-zinc-700"
            >
              {isLoading ? 'Đang lưu...' : 'Lưu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
