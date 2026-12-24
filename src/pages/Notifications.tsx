import { useMemo } from 'react';
import { ArrowRight, Bell, Check, Lightbulb, Target, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { format, startOfMonth, subMonths } from 'date-fns';
import { useFinora } from '../store';
import { categoryBreakdown, money, summarize } from '../utils';
import { Button, notify } from '../ui';
export default function Notifications() {
  const transactions = useFinora((state) => state.transactions); const read = useFinora((state) => state.notificationsRead); const mark = useFinora((state) => state.markNotificationsRead);
  const current = summarize(transactions, 'this-month'); const last = summarize(transactions, 'last-month'); const top = categoryBreakdown(current.filtered)[0];
  const alerts = useMemo(() => [
    { icon: Lightbulb, title: 'Review a larger expense', text: transactions.find((item) => item.merchant === 'Urban Company') ? 'Urban Company was a larger-than-usual purchase in this sample.' : 'Review larger purchases as they appear.', when: 'Today', to: '/app/transactions', tone: 'warning' },
    { icon: Target, title: 'Dining budget check-in', text: 'Your dining budget is getting close to its monthly limit.', when: 'Yesterday', to: '/app/budgets', tone: 'info' },
    { icon: TrendingUp, title: 'Savings pace', text: `Recorded net savings this month are ${money(current.savings)}.`, when: 'This week', to: '/app/analytics', tone: 'good' },
    { icon: Bell, title: 'Monthly spending comparison', text: current.expense <= last.expense ? 'Spending is currently below the previous month.' : 'Spending is currently above the previous month.', when: 'This week', to: '/app/analytics', tone: 'info' },
  ], [transactions, current.savings, current.expense, last.expense]);
  return <main className="page-content"><div className="page-heading"><div><h1>Notifications</h1><p>Useful reminders based on your demo transactions.</p></div><div className="heading-actions"><Button onClick={() => { mark(); notify('All notifications marked as read'); }}><Check size={14} />Mark all as read</Button></div></div><div className="card"><div className="card-header"><div><h2 className="card-title">Recent updates</h2><p className="card-subtitle">{read ? 'You’re all caught up.' : 'A few items to keep on your radar.'}</p></div><span className="badge">{read ? 'Read' : `${alerts.length} new`}</span></div>{alerts.map(({ icon: Icon, title, text, when, to, tone }, index) => <Link key={title} to={to} onClick={mark} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '15px 20px', borderTop: '1px solid var(--border)', background: !read && index === 0 ? 'color-mix(in srgb,var(--primary-soft) 40%,transparent)' : undefined }}><span className={`stat-icon ${tone === 'warning' ? 'badge-warning' : tone === 'good' ? 'badge-income' : ''}`}><Icon size={16} /></span><span style={{ flex: 1 }}><strong style={{ display: 'block', fontSize: 12 }}>{title}</strong><span style={{ display: 'block', fontSize: 11, color: 'var(--muted)', marginTop: 4 }}>{text}</span></span><span style={{ color: 'var(--subtle)', fontSize: 10, whiteSpace: 'nowrap' }}>{when}</span><ArrowRight size={14} color="var(--subtle)" /></Link>)}</div><div className="badge badge-info" style={{ marginTop: 14 }}>Notifications are simulated. No messages are sent externally.</div></main>;
}
