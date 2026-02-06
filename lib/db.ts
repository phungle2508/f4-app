import { createClient } from '@libsql/client';
import type { User, DailyPayment, PaymentWithPayer } from '@/types';

// Get environment variables
const tursoUrl = process.env.TURSO_DATABASE_URL;
const tursoAuthToken = process.env.TURSO_AUTH_TOKEN;

if (!tursoUrl) {
  throw new Error('TURSO_DATABASE_URL environment variable is not set. Please check your .env file.');
}

// Create Turso client
export const client = createClient({
  url: tursoUrl,
  authToken: tursoAuthToken,
});

// Initialize database schema
export async function initDb() {
  // Create users table
  await client.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // Create daily_payments table
  await client.execute(`
    CREATE TABLE IF NOT EXISTS daily_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      payer_id INTEGER NOT NULL REFERENCES users(id),
      amount INTEGER NOT NULL,
      receipt_url TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(date)
    )
  `);

  // Create index for faster date queries
  await client.execute(`
    CREATE INDEX IF NOT EXISTS idx_daily_payments_date ON daily_payments(date)
  `);

  // Seed users from environment variable if empty
  const groupMembers = process.env.GROUP_MEMBERS || 'Alice,Bob,Charlie,David';
  const names = groupMembers.split(',').map(n => n.trim()).filter(n => n);

  for (const name of names) {
    try {
      await client.execute({
        sql: 'INSERT OR IGNORE INTO users (name) VALUES (?)',
        args: [name]
      });
    } catch (e) {
      // Ignore duplicate errors
    }
  }
}

// User operations
export async function getAllUsers(): Promise<User[]> {
  const result = await client.execute('SELECT * FROM users ORDER BY name');
  return result.rows.map((row: any) => ({
    id: row.id as number,
    name: row.name as string,
    created_at: row.created_at as string,
  }));
}

export async function getUserById(id: number): Promise<User | null> {
  const result = await client.execute({
    sql: 'SELECT * FROM users WHERE id = ?',
    args: [id]
  });
  if (result.rows.length === 0) return null;
  const row = result.rows[0] as any;
  return {
    id: row.id as number,
    name: row.name as string,
    created_at: row.created_at as string,
  };
}

// Payment operations
export async function createPayment(
  date: string,
  payerId: number,
  amount: number,
  receiptUrl: string | null = null
): Promise<DailyPayment> {
  const result = await client.execute({
    sql: `
      INSERT INTO daily_payments (date, payer_id, amount, receipt_url)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(date) DO UPDATE SET
        payer_id = excluded.payer_id,
        amount = excluded.amount,
        receipt_url = excluded.receipt_url
      RETURNING *
    `,
    args: [date, payerId, amount, receiptUrl]
  });

  const row = result.rows[0] as any;
  return {
    id: row.id as number,
    date: row.date as string,
    payer_id: row.payer_id as number,
    amount: row.amount as number,
    receipt_url: row.receipt_url as string | null,
    created_at: row.created_at as string,
  };
}

export async function updatePayment(
  id: number,
  amount: number,
  receiptUrl: string | null = null
): Promise<DailyPayment | null> {
  const result = await client.execute({
    sql: `
      UPDATE daily_payments
      SET amount = ?, receipt_url = COALESCE(?, receipt_url)
      WHERE id = ?
      RETURNING *
    `,
    args: [amount, receiptUrl, id]
  });

  if (result.rows.length === 0) return null;
  const row = result.rows[0] as any;
  return {
    id: row.id as number,
    date: row.date as string,
    payer_id: row.payer_id as number,
    amount: row.amount as number,
    receipt_url: row.receipt_url as string | null,
    created_at: row.created_at as string,
  };
}

export async function getPaymentByDate(date: string): Promise<PaymentWithPayer | null> {
  const result = await client.execute({
    sql: `
      SELECT dp.*, u.id as payer_id, u.name as payer_name, u.created_at as payer_created_at
      FROM daily_payments dp
      JOIN users u ON dp.payer_id = u.id
      WHERE dp.date = ?
    `,
    args: [date]
  });

  if (result.rows.length === 0) return null;
  const row = result.rows[0] as any;
  return {
    id: row.id as number,
    date: row.date as string,
    payer_id: row.payer_id as number,
    amount: row.amount as number,
    receipt_url: row.receipt_url as string | null,
    created_at: row.created_at as string,
    payer: {
      id: row.payer_id as number,
      name: row.payer_name as string,
      created_at: row.payer_created_at as string,
    }
  };
}

export async function getPaymentsByDateRange(
  startDate: string,
  endDate: string
): Promise<PaymentWithPayer[]> {
  const result = await client.execute({
    sql: `
      SELECT dp.*, u.id as payer_id, u.name as payer_name, u.created_at as payer_created_at
      FROM daily_payments dp
      JOIN users u ON dp.payer_id = u.id
      WHERE dp.date >= ? AND dp.date <= ?
      ORDER BY dp.date
    `,
    args: [startDate, endDate]
  });

  return result.rows.map((row: any) => ({
    id: row.id as number,
    date: row.date as string,
    payer_id: row.payer_id as number,
    amount: row.amount as number,
    receipt_url: row.receipt_url as string | null,
    created_at: row.created_at as string,
    payer: {
      id: row.payer_id as number,
      name: row.payer_name as string,
      created_at: row.payer_created_at as string,
    }
  }));
}

export async function deletePayment(id: number): Promise<boolean> {
  const result = await client.execute({
    sql: 'DELETE FROM daily_payments WHERE id = ?',
    args: [id]
  });
  return result.rowsAffected > 0;
}

// Cleanup old records (older than 3 weeks)
export async function cleanupOldRecords(): Promise<number> {
  const result = await client.execute(`
    DELETE FROM daily_payments
    WHERE date < datetime('now', '-21 days')
  `);
  return result.rowsAffected;
}

// Get week range (Monday to Sunday) for a given date
export function getWeekRange(date: Date): { start: string; end: string } {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust to Monday
  const monday = new Date(d.setDate(diff));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  return {
    start: formatDate(monday),
    end: formatDate(sunday),
  };
}

export function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function formatCurrency(cents: number): string {
  // VND uses whole numbers (no decimals), stored as cents in database
  // Round to nearest integer and format with Vietnamese thousand separators
  const vndAmount = Math.round(cents / 100);
  return vndAmount.toLocaleString('vi-VN');
}

export function parseCurrencyToCents(value: string): number {
  // VND uses whole numbers, so multiply by 100 for storage (to maintain compatibility)
  return Math.round(parseFloat(value || '0') * 100);
}
