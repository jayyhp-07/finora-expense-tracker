import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useFinora } from '../store';
import { Button } from '../ui';
import { TransactionEditor } from './TransactionEditor';
export default function TransactionFormPage() {
  const { id } = useParams(); const transactions = useFinora((state) => state.transactions); const navigate = useNavigate();
  const transaction = useMemo(() => transactions.find((item) => item.id === id), [transactions, id]);
  if (id && !transaction) return <main className="page-content"><div className="empty-state"><strong>Transaction not found</strong><p>It may have been removed from your account.</p><Link className="button" to="/app/transactions">Back to transactions</Link></div></main>;
  return <main className="page-content" style={{ maxWidth: 850 }}><div className="page-heading"><div><Link to="/app/transactions" className="badge" style={{ marginBottom: 10 }}><ArrowLeft size={12} />Back to transactions</Link><h1>{transaction ? 'Edit transaction' : 'Add a transaction'}</h1><p>Record a clear snapshot of money in or out.</p></div></div><div className="two-col" style={{ alignItems: 'start' }}><div className="card"><div className="card-body"><TransactionEditor transaction={transaction} onDone={() => navigate('/app/transactions')} onCancel={() => navigate('/app/transactions')} /></div></div><div className="card" style={{ padding: 18 }}><div className="ai-kicker"><ShieldCheck size={15} />YOUR DATA, YOUR CONTROL</div><h2 className="card-title">Your account data</h2><p style={{ color: 'var(--muted)', fontSize: 11, lineHeight: 1.7 }}>This record is saved to your authenticated Supabase account. All queries are scoped to your account ID and protected by RLS.</p><div className="badge badge-info">INR only · Passwords never stored in app tables</div></div></div></main>;
}
