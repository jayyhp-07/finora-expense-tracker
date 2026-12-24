import { format } from 'date-fns';

export type TransactionType = 'income' | 'expense';
export type PaymentMethod = 'UPI' | 'Cash' | 'Card' | 'Net Banking' | 'Wallet';
export type Transaction = {
  id: string;
  date: string;
  merchant: string;
  category: string;
  type: TransactionType;
  amount: number;
  paymentMethod?: PaymentMethod;
  notes?: string;
  recurring?: boolean;
};
export type Budget = { id: string; category: string; limit: number; kind: 'category' | 'overall' };
export type Goal = { id: string; name: string; target: number; saved: number; due: string };

export const categories = ['Housing', 'Groceries', 'Dining', 'Transport', 'Utilities', 'Shopping', 'Health', 'Entertainment', 'Subscriptions', 'Travel', 'Salary', 'Freelance', 'Other'];

export const dateLabel = (iso: string) => format(new Date(`${iso}T12:00:00`), 'MMM d, yyyy');
