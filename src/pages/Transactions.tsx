import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createColumnHelper, flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, type RowSelectionState, type SortingState } from '@tanstack/react-table';
import { ArrowDown, ArrowDownUp, ArrowUp, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Copy, Download, Ellipsis, Filter, Plus, Search, Trash2, X } from 'lucide-react';
import { format, isWithinInterval, parseISO, subDays } from 'date-fns';
import type { Transaction } from '../data';
import { useFinora } from '../store';
import { money, signedMoney } from '../utils';
import { Button, Modal, notify } from '../ui';
import { TransactionEditor } from './TransactionEditor';

const helper = createColumnHelper<Transaction>();
export default function Transactions() {
  const transactions = useFinora((state) => state.transactions);
  const deleteTransactions = useFinora((state) => state.deleteTransactions);
  const restoreTransactions = useFinora((state) => state.restoreTransactions);
  const addTransaction = useFinora((state) => state.addTransaction);
  const hidden = useFinora((state) => state.hideAmounts);
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [category, setCategory] = useState('all');
  const [period, setPeriod] = useState('all');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState<SortingState>([{ id: 'date', desc: true }]);
  const [selection, setSelection] = useState<RowSelectionState>({});
  const [editing, setEditing] = useState<Transaction | undefined>();
  const [formDirty, setFormDirty] = useState(false);
  const [addOpen, setAddOpen] = useState(params.get('add') === '1');
  const [details, setDetails] = useState<Transaction | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string[] | null>(null);
  const filtered = useMemo(() => transactions.filter((item) => {
    const haystack = `${item.merchant} ${item.category}`.toLowerCase();
    const itemDate = parseISO(item.date);
    const matchesPeriod = period === 'all' || (period === '7' ? itemDate >= subDays(new Date(), 7) : period === '30' ? itemDate >= subDays(new Date(), 30) : period === 'month' ? item.date.startsWith(format(new Date(), 'yyyy-MM')) : true);
    return haystack.includes(query.toLowerCase()) && (type === 'all' || item.type === type) && (category === 'all' || item.category === category) && matchesPeriod && (!minAmount || item.amount >= Number(minAmount)) && (!maxAmount || item.amount <= Number(maxAmount));
  }), [transactions, query, type, category, period, minAmount, maxAmount]);
  const columns = useMemo(() => [
    helper.display({ id: 'select', header: ({ table }) => <input aria-label="Select all rows" type="checkbox" checked={table.getIsAllPageRowsSelected()} ref={(el) => { if (el) el.indeterminate = table.getIsSomePageRowsSelected(); }} onChange={table.getToggleAllPageRowsSelectedHandler()} />, cell: ({ row }) => <input aria-label={`Select ${row.original.merchant}`} type="checkbox" checked={row.getIsSelected()} onChange={row.getToggleSelectedHandler()} /> }),
    helper.accessor('merchant', { header: 'Merchant', cell: ({ row }) => <div className="merchant-cell"><div className="merchant-icon">{row.original.type === 'income' ? <ArrowDown size={15} /> : <ArrowUp size={15} />}</div><div><div className="merchant-name">{row.original.merchant}</div><div className="merchant-category">{row.original.category}</div></div></div> }),
    helper.accessor('date', { header: 'Date', cell: ({ getValue }) => format(parseISO(getValue()), 'MMM d, yyyy') }),
    helper.accessor('category', { header: 'Category', cell: ({ row }) => <span className={`badge ${row.original.type === 'income' ? 'badge-income' : ''}`}>{row.original.category}</span> }),
    helper.accessor('amount', { header: () => <span style={{ display: 'block', textAlign: 'right' }}>Amount</span>, cell: ({ row }) => <span className={`num ${row.original.type === 'income' ? 'amount-positive' : 'amount-negative'}`} style={{ display: 'block', textAlign: 'right' }}>{signedMoney(row.original, hidden)}</span> }),
    helper.display({ id: 'actions', header: '', cell: ({ row }) => <button className="icon-button" aria-label={`More actions for ${row.original.merchant}`} onClick={() => setDetails(row.original)}><Ellipsis size={17} /></button> }),
  ], [hidden]);
  const table = useReactTable({ data: filtered, columns, state: { sorting: sort, rowSelection: selection }, onSortingChange: setSort, onRowSelectionChange: setSelection, getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getPaginationRowModel: getPaginationRowModel(), enableRowSelection: true, initialState: { pagination: { pageSize: 10 } } });
  useEffect(() => { if (params.get('add') === '1') setAddOpen(true); }, [location.search]);
  const dismissAdd = () => { setAddOpen(false); setEditing(undefined); setFormDirty(false); navigate('/app/transactions', { replace: true }); };
  const requestCloseForm = () => { if (formDirty && !window.confirm('Discard your changes? Your unsaved transaction will be lost.')) return; dismissAdd(); };
  const remove = async (ids: string[]) => {
    if (!ids.length) return;
    const removed = transactions.filter((item) => ids.includes(item.id));
    try {
      await deleteTransactions(ids);
      setSelection({});
      setConfirmDelete(null);
      notify(`${removed.length} transaction${removed.length === 1 ? '' : 's'} deleted`, 'Undo', () => {
        void restoreTransactions(removed)
          .then(() => notify('Deleted transactions restored'))
          .catch((error: unknown) => notify(error instanceof Error ? error.message : 'Could not restore transactions'));
      });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not delete transactions');
    }
  };
  const duplicate = async (item: Transaction) => {
    const { id: _id, ...copy } = item;
    try {
      await addTransaction({ ...copy, merchant: `${copy.merchant} (copy)`, date: format(new Date(), 'yyyy-MM-dd') });
      setDetails(null);
      notify('Transaction duplicated');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not duplicate transaction');
    }
  };
  const exportCsv = () => {
    const header = ['Date', 'Merchant', 'Type', 'Category', 'Amount (INR)'];
    const rows = filtered.map((item) => [item.date, item.merchant, item.type, item.category, item.amount]);
    const csv = [header, ...rows].map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `finora-transactions-${format(new Date(), 'yyyy-MM-dd')}.csv`; a.click(); URL.revokeObjectURL(url); notify('Filtered transactions exported');
  };
  const clearFilters = () => { setQuery(''); setType('all'); setCategory('all'); setPeriod('all'); setMinAmount(''); setMaxAmount(''); };
  const activeFilters = [type !== 'all' ? { label: `Type: ${type}`, clear: () => setType('all') } : null, category !== 'all' ? { label: category, clear: () => setCategory('all') } : null, period !== 'all' ? { label: period === 'month' ? 'This month' : `Last ${period} days`, clear: () => setPeriod('all') } : null, minAmount || maxAmount ? { label: `₹${minAmount || '0'}–₹${maxAmount || '∞'}`, clear: () => { setMinAmount(''); setMaxAmount(''); } } : null].filter(Boolean) as { label: string; clear: () => void }[];
  return <main className="page-content">
    <div className="page-heading"><div><h1>Transactions</h1><p>Every rupee, accounted for. {transactions.length} records in your account.</p></div><div className="heading-actions"><Button onClick={exportCsv}><Download size={15} />Export CSV</Button><Button variant="primary" onClick={() => setAddOpen(true)}><Plus size={16} />Add transaction</Button></div></div>
    <div className="card"><div className="card-header" style={{ alignItems: 'center', flexWrap: 'wrap' }}><div className="filter-row" style={{ flex: 1 }}><div style={{ position: 'relative', minWidth: 200, flex: 1, maxWidth: 330 }}><Search size={15} style={{ position: 'absolute', top: 10, left: 10, color: 'var(--subtle)' }} /><input aria-label="Search transactions" className="input" style={{ paddingLeft: 32 }} placeholder="Search transactions..." value={query} onChange={(e) => setQuery(e.target.value)} /></div><Button onClick={() => setShowFilters(!showFilters)} className={showFilters ? 'active' : ''}><Filter size={14} />Filters{activeFilters.length > 0 && <span className="badge badge-info">{activeFilters.length}</span>}</Button><select aria-label="Transaction date range" className="select" value={period} onChange={(e) => setPeriod(e.target.value)}><option value="all">All time</option><option value="month">This month</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></div><span className="badge">{filtered.length} results</span></div>
      {showFilters && <div style={{ padding: '0 20px 14px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(125px,1fr))', gap: 8 }}><select aria-label="Filter by type" className="select" value={type} onChange={(e) => setType(e.target.value)}><option value="all">All types</option><option value="expense">Expenses</option><option value="income">Income</option></select><select aria-label="Filter by category" className="select" value={category} onChange={(e) => setCategory(e.target.value)}><option value="all">All categories</option>{[...new Set(transactions.map((item) => item.category))].sort().map((item) => <option key={item}>{item}</option>)}</select><input aria-label="Minimum amount" className="input" type="number" placeholder="Min ₹" value={minAmount} onChange={(e) => setMinAmount(e.target.value)} /><input aria-label="Maximum amount" className="input" type="number" placeholder="Max ₹" value={maxAmount} onChange={(e) => setMaxAmount(e.target.value)} /><Button onClick={clearFilters}><X size={14} />Clear filters</Button></div>}
      {activeFilters.length > 0 && <div style={{ display: 'flex', gap: 6, padding: '0 20px 13px', flexWrap: 'wrap' }}>{activeFilters.map((filter) => <span key={filter.label} className="filter-chip">{filter.label}<button onClick={filter.clear} aria-label={`Remove ${filter.label} filter`}><X size={12} /></button></span>)}</div>}
      {Object.keys(selection).length > 0 && <div style={{ margin: '0 20px 12px', borderRadius: 9, background: 'var(--primary-soft)', padding: '8px 11px', display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, color: 'var(--primary)' }}>{Object.keys(selection).length} selected <Button className="button-danger" onClick={() => setConfirmDelete(table.getSelectedRowModel().rows.map((row) => row.original.id))}><Trash2 size={13} />Delete selected</Button><Button onClick={() => setSelection({})}>Clear selection</Button></div>}
      {filtered.length === 0 ? <div className="empty-state"><div className="empty-icon"><Search size={20} /></div><strong>{transactions.length ? 'No matching transactions' : 'No transactions yet'}</strong><p>{transactions.length ? 'Try adjusting your filters or search terms.' : 'Add your first transaction to start tracking.'}</p>{transactions.length ? <Button onClick={clearFilters}>Clear filters</Button> : <Button variant="primary" onClick={() => setAddOpen(true)}><Plus size={14} />Add transaction</Button>}</div> : <><div className="table-wrap transaction-table"><table><thead>{table.getHeaderGroups().map((group) => <tr key={group.id}>{group.headers.map((header) => <th key={header.id} onClick={header.column.getCanSort() ? header.column.getToggleSortingHandler() : undefined} style={{ cursor: header.column.getCanSort() ? 'pointer' : undefined }}>{header.isPlaceholder ? null : <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>{flexRender(header.column.columnDef.header, header.getContext())}{header.column.getIsSorted() === 'asc' ? <ArrowUp size={12} /> : header.column.getIsSorted() === 'desc' ? <ArrowDown size={12} /> : header.column.getCanSort() ? <ArrowDownUp size={11} /> : null}</span>}</th>)}</tr>)}</thead><tbody>{table.getRowModel().rows.map((row) => <tr key={row.id} onDoubleClick={() => setDetails(row.original)}>{row.getVisibleCells().map((cell) => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)}</tbody></table></div><div className="mobile-transactions">{table.getRowModel().rows.map((row) => { const item = row.original; return <article className="mobile-transaction" key={item.id} onClick={() => setDetails(item)}><div className="merchant-cell"><div className="merchant-icon">{item.type === 'income' ? <ArrowDown size={15} /> : <ArrowUp size={15} />}</div><div style={{ minWidth: 0 }}><div className="merchant-name">{item.merchant}</div><div className="merchant-category">{item.category}</div></div><strong className={`num ${item.type === 'income' ? 'amount-positive' : 'amount-negative'}`} style={{ marginLeft: 'auto', alignSelf: 'flex-start' }}>{signedMoney(item, hidden)}</strong></div><div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, color: 'var(--muted)', fontSize: 10 }}><span>{format(parseISO(item.date), 'MMM d, yyyy')}</span></div></article>; })}</div><div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '13px 15px', borderTop: '1px solid var(--border)', color: 'var(--muted)', fontSize: 10 }}><span>Page {table.getState().pagination.pageIndex + 1} of {Math.max(table.getPageCount(), 1)}</span><div style={{ display: 'flex', gap: 6 }}><Button aria-label="Previous page" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}><ChevronLeft size={14} />Previous</Button><Button aria-label="Next page" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>Next<ChevronRight size={14} /></Button></div></div></>}
    </div>
    <Modal open={addOpen || Boolean(editing)} onClose={requestCloseForm} title={editing ? 'Edit transaction' : 'Add transaction'} description="Keep your records clear and up to date."><TransactionEditor key={editing?.id ?? `new-${params.get('type') ?? 'expense'}`} transaction={editing} defaultType={params.get('type') === 'income' ? 'income' : 'expense'} onDone={dismissAdd} onCancel={dismissAdd} onDirtyChange={setFormDirty} /></Modal>
    <Modal open={Boolean(details)} onClose={() => setDetails(null)} title="Transaction details" description={details?.merchant}><div style={{ display: 'grid', gap: 12, marginBottom: 18 }}>{details && <><div style={{ fontSize: 28, fontWeight: 700 }} className={`num ${details.type === 'income' ? 'amount-positive' : ''}`}>{signedMoney(details, hidden)}</div><div className="two-col"><Detail label="Date" value={format(parseISO(details.date), 'MMMM d, yyyy')} /><Detail label="Category" value={details.category} /><Detail label="Type" value={details.type} /></div></>}</div><div className="dialog-footer" style={{ justifyContent: 'space-between' }}><Button className="button-danger" onClick={() => { if (details) setConfirmDelete([details.id]); setDetails(null); }}><Trash2 size={14} />Delete</Button><div style={{ display: 'flex', gap: 7 }}><Button onClick={() => { if (details) void duplicate(details); }}><Copy size={14} />Duplicate</Button><Button variant="primary" onClick={() => { setEditing(details ?? undefined); setDetails(null); }}>Edit</Button></div></div></Modal>
    <Modal open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} title="Delete transaction?" description="This action will remove the selected record from your account."><div style={{ fontSize: 12, color: 'var(--muted)' }}>You can restore it immediately using Undo.</div><div className="dialog-footer"><Button onClick={() => setConfirmDelete(null)}>Cancel</Button><Button variant="danger" onClick={() => { if (confirmDelete) void remove(confirmDelete); }}><Trash2 size={14} />Delete</Button></div></Modal>
  </main>;
}
function Detail({ label, value }: { label: string; value: string }) { return <div><div style={{ color: 'var(--muted)', fontSize: 10, marginBottom: 3 }}>{label}</div><strong style={{ fontSize: 12, textTransform: label === 'Type' ? 'capitalize' : undefined }}>{value}</strong></div>; }
