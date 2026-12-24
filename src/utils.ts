import { addMonths, endOfMonth, format, isWithinInterval, startOfMonth, subMonths, subYears } from 'date-fns';
import type { Transaction } from './data';

export const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const money = (amount: number, hidden = false) => hidden ? '••••••' : currency.format(Math.abs(amount));
export const signedMoney = (transaction: Transaction, hidden = false) => hidden ? '••••••' : `${transaction.type === 'income' ? '+' : '−'}${currency.format(transaction.amount)}`;
export type DateRange = 'this-month' | 'last-month' | '3-months' | '6-months' | 'year';
export function rangeBounds(range: DateRange, now = new Date()) {
  const end = endOfMonth(now);
  const start = range === 'this-month' ? startOfMonth(now) : range === 'last-month' ? startOfMonth(subMonths(now, 1)) : range === '3-months' ? startOfMonth(subMonths(now, 2)) : range === '6-months' ? startOfMonth(subMonths(now, 5)) : startOfMonth(subYears(now, 1));
  const actualEnd = range === 'last-month' ? endOfMonth(subMonths(now, 1)) : end;
  return { start, end: actualEnd };
}
export function inRange(transaction: Transaction, range: DateRange, now = new Date()) {
  const date = new Date(`${transaction.date}T12:00:00`);
  return isWithinInterval(date, rangeBounds(range, now));
}
export function summarize(transactions: Transaction[], range: DateRange = 'this-month') {
  const filtered = transactions.filter((item) => inRange(item, range));
  const income = filtered.filter((item) => item.type === 'income').reduce((total, item) => total + item.amount, 0);
  const expense = filtered.filter((item) => item.type === 'expense').reduce((total, item) => total + item.amount, 0);
  const balance = transactions.reduce((total, item) => total + (item.type === 'income' ? item.amount : -item.amount), 0);
  return { filtered, income, expense, balance, savings: income - expense, savingsRate: income ? Math.max(0, Math.round(((income - expense) / income) * 100)) : 0 };
}
export function categoryBreakdown(transactions: Transaction[]) {
  const map = new Map<string, number>();
  transactions.filter((item) => item.type === 'expense').forEach((item) => map.set(item.category, (map.get(item.category) || 0) + item.amount));
  return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}
export function monthlyBreakdown(transactions: Transaction[], count = 6) {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const monthDate = subMonths(startOfMonth(now), count - index - 1);
    const key = format(monthDate, 'yyyy-MM');
    const month = transactions.filter((item) => item.date.startsWith(key));
    return {
      month: format(monthDate, 'MMM'),
      income: month.filter((item) => item.type === 'income').reduce((n, item) => n + item.amount, 0),
      expense: month.filter((item) => item.type === 'expense').reduce((n, item) => n + item.amount, 0),
    };
  });
}
export function monthlyBreakdownForRange(transactions: Transaction[], range: DateRange) {
  const { start, end } = rangeBounds(range);
  const monthCount = Math.max(1, (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1);
  return Array.from({ length: monthCount }, (_, index) => {
    const monthDate = addMonths(startOfMonth(start), index);
    const key = format(monthDate, 'yyyy-MM');
    const month = transactions.filter((item) => item.date.startsWith(key));
    return {
      month: format(monthDate, 'MMM'),
      income: month.filter((item) => item.type === 'income').reduce((n, item) => n + item.amount, 0),
      expense: month.filter((item) => item.type === 'expense').reduce((n, item) => n + item.amount, 0),
    };
  });
}
export function paymentBreakdown(transactions: Transaction[]) {
  const map = new Map<string, number>();
  transactions.filter((item) => item.type === 'expense').forEach((item) => {
    if (!item.paymentMethod) return;
    const method = item.paymentMethod;
    map.set(method, (map.get(method) || 0) + item.amount);
  });
  return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}
export function suggestCategory(merchant: string): string {
  const text = merchant.toLowerCase();
  if (/swiggy|zomato|restaurant|cafe|food|dining/.test(text)) return 'Dining';
  if (/bigbasket|grocery|fresh to home|market/.test(text)) return 'Groceries';
  if (/rent|residency|landlord/.test(text)) return 'Housing';
  if (/uber|ola|metro|petrol|fuel/.test(text)) return 'Transport';
  if (/electricity|bescom|water|internet|utility/.test(text)) return 'Utilities';
  if (/salary|payroll/.test(text)) return 'Salary';
  if (/freelance|studio|client/.test(text)) return 'Freelance';
  if (/spotify|netflix|prime|subscription/.test(text)) return 'Subscriptions';
  if (/amazon|myntra|shop|electronics/.test(text)) return 'Shopping';
  if (/pharmacy|apollo|hospital|clinic/.test(text)) return 'Health';
  if (/flight|hotel|indigo|travel/.test(text)) return 'Travel';
  return 'Other';
}
export function answerFromTransactions(question: string, transactions: Transaction[]) {
  const q = question.toLowerCase();
  const current = summarize(transactions, 'this-month');
  const breakdown = categoryBreakdown(current.filtered);
  if (/unusual|unusual expense|stand out|outlier/.test(q)) {
    const unusual = current.filtered.filter((item) => item.type === 'expense' && item.amount >= 5000).sort((a, b) => b.amount - a.amount);
    if (!unusual.length) return 'I did not find an expense above ₹5,000 in this month’s recorded transactions. That does not necessarily mean every transaction is typical.';
    return `I found ${unusual.length} larger ${unusual.length === 1 ? 'expense' : 'expenses'} this month. ${unusual.map((item) => `${item.merchant} at ${currency.format(item.amount)}`).join(', ')}. These are flagged by amount only; please review them to confirm whether they are unusual for you.`;
  }
  if (/next month|forecast|estimate|predict/.test(q)) {
    const recent = monthlyBreakdown(transactions, 3);
    const average = recent.length ? Math.round(recent.reduce((total, item) => total + item.expense, 0) / recent.length) : 0;
    return `A simple estimate for next month is around ${currency.format(average)} in expenses, based on the average of the last three recorded months (${recent.map((item) => `${item.month}: ${currency.format(item.expense)}`).join(', ')}). This is a backward-looking estimate, not a prediction or financial advice.`;
  }
  if (/save|saving|reduce|cut back|recommend/.test(q)) {
    const top = breakdown[0];
    if (!top) return 'There are no expense records in this period yet. Add a few transactions and I can look for a pattern.';
    const candidates = transactions.filter((item) => item.category === top.name && item.type === 'expense');
    const takeout = candidates.filter((item) => /swiggy|zomato/i.test(item.merchant)).reduce((n, item) => n + item.amount, 0);
    return `Your largest category this month is ${top.name} at ${currency.format(top.value)}. A practical first step could be reviewing ${top.name.toLowerCase()} purchases before they happen. ${takeout > 0 ? `Food delivery totals ${currency.format(takeout)}; setting a personal weekly cap may help.` : 'Try comparing this category with your own target next month.'} This is a general observation, not financial advice.`;
  }
  if (/balance|net worth|total/.test(q)) return `Across your recorded transactions, your net cash flow is ${currency.format(current.balance)}.`;
  if (/income|earn/.test(q)) return `Your recorded income this month is ${currency.format(current.income)} from ${current.filtered.filter((item) => item.type === 'income').length} transaction(s).`;
  if (/spend|expense|spent/.test(q)) {
    const category = breakdown.find((item) => q.includes(item.name.toLowerCase()));
    if (category) return `You spent ${currency.format(category.value)} on ${category.name.toLowerCase()} this month, based on your recorded transactions.`;
    return `Your recorded expenses this month total ${currency.format(current.expense)}. The largest category is ${breakdown[0]?.name ?? 'not available'} at ${breakdown[0] ? currency.format(breakdown[0].value) : '₹0'}.`;
  }
  if (/top category|biggest category|category/.test(q)) return breakdown.length ? `${breakdown[0].name} is your top expense category this month at ${currency.format(breakdown[0].value)} (${Math.round((breakdown[0].value / Math.max(current.expense, 1)) * 100)}% of recorded expenses).` : 'There are no expense records in this period yet.';
  return 'I can answer questions about your recorded spending, income, category totals, unusual larger expenses, and simple saving ideas.';
}
