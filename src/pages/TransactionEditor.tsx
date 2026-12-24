import { useEffect, useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import { categories, type Transaction, type TransactionType } from '../data';
import { useFinora } from '../store';
import { suggestCategory } from '../utils';
import { Button, notify } from '../ui';

const schema = z.object({
  type: z.enum(['expense', 'income']),
  amount: z.coerce.number().positive('Enter an amount greater than zero').max(100000000, 'Amount is too large'),
  merchant: z.string().trim().min(2, 'Enter a name with at least two characters').max(70),
  category: z.string().min(1, 'Choose a category'),
  date: z.string().min(1, 'Choose a date'),
});
type FormValues = z.infer<typeof schema>;
type FormInput = z.input<typeof schema>;
const initialValues: FormValues = { type: 'expense', amount: 0, merchant: '', category: 'Dining', date: format(new Date(), 'yyyy-MM-dd') };

export function TransactionEditor({ transaction, defaultType = 'expense', onDone, onCancel, onDirtyChange }: { transaction?: Transaction; defaultType?: TransactionType; onDone: () => void; onCancel: () => void; onDirtyChange?: (dirty: boolean) => void }) {
  const addTransaction = useFinora((state) => state.addTransaction);
  const customCategories = useFinora((state) => state.customCategories);
  const updateTransaction = useFinora((state) => state.updateTransaction);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const initial = useMemo<FormValues>(() => transaction ? { type: transaction.type, amount: transaction.amount, merchant: transaction.merchant, category: transaction.category, date: transaction.date } : { ...initialValues, type: defaultType }, [transaction, defaultType]);
  const { register, handleSubmit, watch, setValue, reset, formState: { errors, isDirty } } = useForm<FormInput, unknown, FormValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const watched = watch();
  const suggestion = suggestCategory(watched.merchant || '');
  useEffect(() => { if (!transaction && watched.merchant && suggestion !== watched.category) setValue('category', suggestion, { shouldDirty: true }); }, [watched.merchant, suggestion, watched.category, setValue, transaction]);
  useEffect(() => {
    if (!isDirty || submitted) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [isDirty, submitted]);
  useEffect(() => { onDirtyChange?.(isDirty); }, [isDirty, onDirtyChange]);
  const submit = async (values: FormValues) => {
    setSaveError('');
    setSaving(true);
    const record = { ...values, amount: Number(values.amount), type: values.type as TransactionType };
    try {
      if (transaction) await updateTransaction(transaction.id, record);
      else await addTransaction(record);
      setSubmitted(true);
      reset(values);
      notify(transaction ? 'Transaction updated' : `${values.type === 'income' ? 'Income' : 'Expense'} added`);
      window.setTimeout(onDone, 280);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save this transaction.');
    } finally {
      setSaving(false);
    }
  };
  const cancel = () => {
    if (isDirty && !submitted && !window.confirm('Discard your changes? Your unsaved transaction will be lost.')) return;
    onCancel();
  };
  return <form onSubmit={handleSubmit(submit)}>
    <div className="form-field"><span className="form-label">Transaction type</span><div style={{ display: 'flex', gap: 7 }}><button type="button" className={`button ${watched.type === 'expense' ? 'button-primary' : ''}`} onClick={() => setValue('type', 'expense', { shouldDirty: true })}>Expense</button><button type="button" className={`button ${watched.type === 'income' ? 'button-primary' : ''}`} onClick={() => setValue('type', 'income', { shouldDirty: true })}>Income</button></div></div>
    <div className="form-row"><div className="form-field"><label className="form-label" htmlFor="transaction-amount">Amount (₹)</label><input id="transaction-amount" className="input num" type="number" min="1" step="1" placeholder="0" {...register('amount')} />{errors.amount && <div className="form-error">{errors.amount.message}</div>}</div><div className="form-field"><label className="form-label" htmlFor="transaction-date">Date</label><input id="transaction-date" className="input" type="date" {...register('date')} />{errors.date && <div className="form-error">{errors.date.message}</div>}</div></div>
    <div className="form-row"><div className="form-field"><label className="form-label" htmlFor="transaction-merchant">Merchant / source</label><input id="transaction-merchant" className="input" placeholder="e.g. Swiggy, Monthly salary" {...register('merchant')} />{errors.merchant && <div className="form-error">{errors.merchant.message}</div>}</div><div className="form-field"><label className="form-label" htmlFor="transaction-category">Category</label><select id="transaction-category" className="select" style={{ width: '100%' }} {...register('category')}>{[...categories, ...customCategories].map((category) => <option key={category}>{category}</option>)}</select>{errors.category && <div className="form-error">{errors.category.message}</div>}</div></div>
    {watched.merchant && suggestion && <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '9px 10px', margin: '-4px 0 12px', borderRadius: 8, background: 'var(--info-bg)', color: 'var(--info)', fontSize: 10 }}><span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Sparkles size={13} />AI suggests <strong>{suggestion}</strong></span>{watched.category !== suggestion && <button type="button" className="button" style={{ minHeight: 27, fontSize: 10 }} onClick={() => setValue('category', suggestion, { shouldDirty: true })}>Use suggestion</button>}</div>}
    {saveError && <div className="form-error" role="alert">{saveError}</div>}
    <div className="dialog-footer"><Button type="button" onClick={cancel} disabled={saving}>Cancel</Button><Button type="submit" variant="primary" disabled={submitted || saving}>{saving ? 'Saving…' : transaction ? 'Save changes' : 'Add transaction'}</Button></div>
  </form>;
}
