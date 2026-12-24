import { create } from 'zustand';
import { supabase } from './supabase';
import type { Budget, Goal, Transaction } from './data';

type TransactionRow = {
  id: string;
  user_id: string;
  title: string;
  transaction_date: string;
  amount: number;
  category: string;
  type: string;
};

type BudgetRow = {
  id: string;
  user_id: string;
  category: string;
  amount: number;
};

type FinoraState = {
  activeUserId: string | null;
  transactions: Transaction[];
  budgets: Budget[];
  goals: Goal[];
  theme: 'light' | 'dark' | 'system';
  hideAmounts: boolean;
  notificationsRead: boolean;
  customCategories: string[];
  loadUserData: (userId: string) => Promise<void>;
  clearUserData: () => void;
  addTransaction: (transaction: Omit<Transaction, 'id'>) => Promise<void>;
  updateTransaction: (id: string, transaction: Omit<Transaction, 'id'>) => Promise<void>;
  deleteTransactions: (ids: string[]) => Promise<void>;
  restoreTransactions: (transactions: Transaction[]) => Promise<void>;
  addBudget: (budget: Omit<Budget, 'id'>) => Promise<void>;
  updateBudget: (id: string, budget: Omit<Budget, 'id'>) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  contribute: (id: string, amount: number) => void;
  addGoal: (goal: Omit<Goal, 'id'>) => void;
  deleteGoal: (id: string) => void;
  setTheme: (theme: FinoraState['theme']) => void;
  toggleHideAmounts: () => void;
  markNotificationsRead: () => void;
  addCustomCategory: (category: string) => void;
  deleteCustomCategory: (category: string) => void;
};

const mapTransaction = (row: TransactionRow): Transaction => {
  if (row.type !== 'income' && row.type !== 'expense') {
    throw new Error(`Transaction ${row.id} has an unsupported type.`);
  }
  return {
    id: row.id,
    date: row.transaction_date.slice(0, 10),
    merchant: row.title,
    category: row.category,
    type: row.type,
    amount: Number(row.amount),
  };
};

const mapBudget = (row: BudgetRow): Budget => ({
  id: row.id,
  category: row.category,
  limit: Number(row.amount),
  kind: row.category === 'Overall monthly' ? 'overall' : 'category',
});

function requireUserId(userId: string | null): string {
  if (!userId) throw new Error('Your session is not ready. Please sign in again.');
  return userId;
}

function throwDataError(action: string, error: { message: string }) {
  throw new Error(`Could not ${action}: ${error.message}`);
}

let dataLoadSequence = 0;

export const useFinora = create<FinoraState>((set, get) => ({
  activeUserId: null,
  transactions: [],
  budgets: [],
  goals: [],
  theme: 'system',
  hideAmounts: false,
  notificationsRead: false,
  customCategories: [],
  loadUserData: async (userId) => {
    const request = ++dataLoadSequence;
    const [transactionResult, budgetResult] = await Promise.all([
      supabase
        .from('transactions')
        .select('id,user_id,title,transaction_date,amount,category,type')
        .eq('user_id', userId)
        .order('transaction_date', { ascending: false }),
      supabase
        .from('budgets')
        .select('id,user_id,category,amount')
        .eq('user_id', userId),
    ]);

    if (transactionResult.error) throwDataError('load transactions', transactionResult.error);
    if (budgetResult.error) throwDataError('load budgets', budgetResult.error);
    if (request !== dataLoadSequence) return;

    const transactions = (transactionResult.data as TransactionRow[]).map(mapTransaction);
    const budgets = (budgetResult.data as BudgetRow[]).map(mapBudget);
    set({ activeUserId: userId, transactions, budgets });
  },
  clearUserData: () => {
    dataLoadSequence++;
    set({
      activeUserId: null,
      transactions: [],
      budgets: [],
      goals: [],
      customCategories: [],
    });
  },
  addTransaction: async (transaction) => {
    const userId = requireUserId(get().activeUserId);
    const { data, error } = await supabase
      .from('transactions')
      .insert({
        user_id: userId,
        title: transaction.merchant,
        transaction_date: transaction.date,
        amount: transaction.amount,
        category: transaction.category,
        type: transaction.type,
      })
      .select('id,user_id,title,transaction_date,amount,category,type')
      .single();

    if (error) throwDataError('save transaction', error);
    set((state) => ({
      transactions: [mapTransaction(data as TransactionRow), ...state.transactions]
        .sort((a, b) => b.date.localeCompare(a.date)),
    }));
  },
  updateTransaction: async (id, transaction) => {
    const userId = requireUserId(get().activeUserId);
    const { data, error } = await supabase
      .from('transactions')
      .update({
        title: transaction.merchant,
        transaction_date: transaction.date,
        amount: transaction.amount,
        category: transaction.category,
        type: transaction.type,
      })
      .eq('id', id)
      .eq('user_id', userId)
      .select('id,user_id,title,transaction_date,amount,category,type')
      .single();

    if (error) throwDataError('update transaction', error);
    const updated = mapTransaction(data as TransactionRow);
    set((state) => ({
      transactions: state.transactions
        .map((item) => item.id === id ? updated : item)
        .sort((a, b) => b.date.localeCompare(a.date)),
    }));
  },
  deleteTransactions: async (ids) => {
    const userId = requireUserId(get().activeUserId);
    const { data, error } = await supabase
      .from('transactions')
      .delete()
      .in('id', ids)
      .eq('user_id', userId)
      .select('id');

    if (error) throwDataError('delete transactions', error);
    if (!data || data.length !== ids.length) {
      throw new Error('Some transactions were not deleted. Refresh and try again.');
    }
    set((state) => ({ transactions: state.transactions.filter((item) => !ids.includes(item.id)) }));
  },
  restoreTransactions: async (transactions) => {
    const userId = requireUserId(get().activeUserId);
    const rows = transactions.map((item) => ({
      id: item.id,
      user_id: userId,
      title: item.merchant,
      transaction_date: item.date,
      amount: item.amount,
      category: item.category,
      type: item.type,
    }));
    const { data, error } = await supabase
      .from('transactions')
      .insert(rows)
      .select('id,user_id,title,transaction_date,amount,category,type');

    if (error) throwDataError('restore transactions', error);
    const restored = (data as TransactionRow[]).map(mapTransaction);
    set((state) => ({
      transactions: [...state.transactions, ...restored].sort((a, b) => b.date.localeCompare(a.date)),
    }));
  },
  addBudget: async (budget) => {
    const userId = requireUserId(get().activeUserId);
    const { data, error } = await supabase
      .from('budgets')
      .insert({ user_id: userId, category: budget.category, amount: budget.limit })
      .select('id,user_id,category,amount')
      .single();

    if (error) throwDataError('save budget', error);
    set((state) => ({ budgets: [...state.budgets, mapBudget(data as BudgetRow)] }));
  },
  updateBudget: async (id, budget) => {
    const userId = requireUserId(get().activeUserId);
    const { data, error } = await supabase
      .from('budgets')
      .update({ category: budget.category, amount: budget.limit })
      .eq('id', id)
      .eq('user_id', userId)
      .select('id,user_id,category,amount')
      .single();

    if (error) throwDataError('update budget', error);
    const updated = mapBudget(data as BudgetRow);
    set((state) => ({ budgets: state.budgets.map((item) => item.id === id ? updated : item) }));
  },
  deleteBudget: async (id) => {
    const userId = requireUserId(get().activeUserId);
    const { data, error } = await supabase
      .from('budgets')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id')
      .single();

    if (error) throwDataError('delete budget', error);
    if (!data) throw new Error('Budget not found or you do not have permission to delete it.');
    set((state) => ({ budgets: state.budgets.filter((item) => item.id !== id) }));
  },
  contribute: (id, amount) => set((state) => ({
    goals: state.goals.map((goal) => goal.id === id ? { ...goal, saved: goal.saved + amount } : goal),
  })),
  addGoal: (goal) => set((state) => ({ goals: [...state.goals, { ...goal, id: crypto.randomUUID() }] })),
  deleteGoal: (id) => set((state) => ({ goals: state.goals.filter((goal) => goal.id !== id) })),
  setTheme: (theme) => {
    try { localStorage.setItem('finora-theme', theme); } catch { /* local storage may be unavailable */ }
    set({ theme });
  },
  toggleHideAmounts: () => set((state) => ({ hideAmounts: !state.hideAmounts })),
  markNotificationsRead: () => set({ notificationsRead: true }),
  addCustomCategory: (category) => set((state) => ({
    customCategories: state.customCategories.includes(category) ? state.customCategories : [...state.customCategories, category],
  })),
  deleteCustomCategory: (category) => set((state) => ({
    customCategories: state.customCategories.filter((item) => item !== category),
  })),
}));
