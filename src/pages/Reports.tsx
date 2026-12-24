import { useMemo, useState } from 'react';
import { Download, FileChartColumn, FileDown, Printer, ReceiptText } from 'lucide-react';
import { format, subMonths } from 'date-fns';
import { jsPDF } from 'jspdf';
import { useFinora } from '../store';
import { categoryBreakdown, money, summarize } from '../utils';
import { Button, notify } from '../ui';

export default function Reports() {
  const transactions = useFinora((state) => state.transactions);
  const hidden = useFinora((state) => state.hideAmounts);
  const [period, setPeriod] = useState('this-month');
  const [reportType, setReportType] = useState('summary');
  const [notice, setNotice] = useState('');
  const range = useMemo(() => transactions.filter((item) => period === 'this-month' ? item.date.startsWith(format(new Date(), 'yyyy-MM')) : period === 'last-month' ? item.date.startsWith(format(subMonths(new Date(), 1), 'yyyy-MM')) : period === '3-months' ? item.date >= format(subMonths(new Date(), 2), 'yyyy-MM-01') : period === '6-months' ? item.date >= format(subMonths(new Date(), 5), 'yyyy-MM-01') : true), [transactions, period]);
  const summary = summarize(range, 'year');
  const categories = categoryBreakdown(range);
  const titlePeriod = period === 'this-month' ? format(new Date(), 'MMMM yyyy') : period === 'last-month' ? format(subMonths(new Date(), 1), 'MMMM yyyy') : period === '3-months' ? 'Last 3 months' : period === '6-months' ? 'Last 6 months' : 'All time';
  const exportCsv = () => {
    const rows = [['Finora report', titlePeriod], [], ['Date', 'Merchant', 'Type', 'Category', 'Amount (INR)'], ...range.map((item) => [item.date, item.merchant, item.type, item.category, String(item.amount)])];
    const csv = rows.map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `finora-report-${format(new Date(), 'yyyy-MM-dd')}.csv`; anchor.click(); URL.revokeObjectURL(url); notify('CSV report downloaded');
  };
  const exportPdf = async () => {
    await document.fonts.ready;
    const canvas = document.createElement('canvas'); canvas.width = 1240; canvas.height = 1754;
    const ctx = canvas.getContext('2d'); if (!ctx) { notify('Could not generate the PDF in this browser'); return; }
    ctx.fillStyle = '#FAF9F6'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0F5C4A'; ctx.fillRect(0, 0, canvas.width, 22);
    ctx.fillStyle = '#17211E'; ctx.font = '700 52px "DM Sans", sans-serif'; ctx.fillText('finora.', 82, 112);
    ctx.fillStyle = '#0F5C4A'; ctx.font = '500 16px "DM Sans", sans-serif'; ctx.fillText('PERSONAL FINANCE REPORT', 82, 164);
    ctx.fillStyle = '#17211E'; ctx.font = '700 42px "DM Sans", sans-serif'; ctx.fillText(titlePeriod, 82, 238);
    ctx.fillStyle = '#5F6B67'; ctx.font = '20px "DM Sans", sans-serif'; ctx.fillText(`Prepared ${format(new Date(), 'MMMM d, yyyy')}`, 82, 278);
    ctx.strokeStyle = '#E7E4DC'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(82, 315); ctx.lineTo(1158, 315); ctx.stroke();
    const cards = [{ label: 'TOTAL INCOME', value: money(summary.income) }, { label: 'TOTAL EXPENSES', value: money(summary.expense) }, { label: 'NET SAVINGS', value: money(summary.savings) }];
    cards.forEach((card, index) => { const x = 82 + index * 365; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#E7E4DC'; ctx.lineWidth = 2; ctx.roundRect(x, 355, 330, 170, 15); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#5F6B67'; ctx.font = '600 16px "DM Sans", sans-serif'; ctx.fillText(card.label, x + 24, 398); ctx.fillStyle = '#17211E'; ctx.font = '700 31px "DM Sans", sans-serif'; ctx.fillText(card.value, x + 24, 465); });
    ctx.fillStyle = '#17211E'; ctx.font = '700 25px "DM Sans", sans-serif'; ctx.fillText('Spending by category', 82, 606);
    let y = 665; categories.slice(0, 7).forEach((item, index) => { ctx.fillStyle = ['#0F5C4A', '#B08A3E', '#6A8C7D', '#CA7969', '#7893A0', '#A7B98B'][index % 6]; ctx.beginPath(); ctx.roundRect(82, y - 18, 12, 12, 3); ctx.fill(); ctx.fillStyle = '#17211E'; ctx.font = '500 18px "DM Sans", sans-serif'; ctx.fillText(item.name, 110, y - 5); ctx.fillStyle = '#5F6B67'; ctx.textAlign = 'right'; ctx.fillText(money(item.value), 1158, y - 5); ctx.textAlign = 'left'; ctx.strokeStyle = '#E7E4DC'; ctx.beginPath(); ctx.moveTo(82, y + 20); ctx.lineTo(1158, y + 20); ctx.stroke(); y += 59; });
    if (reportType !== 'summary') {
      y += 38; ctx.fillStyle = '#17211E'; ctx.font = '700 25px "DM Sans", sans-serif'; ctx.fillText(reportType === 'transactions' ? 'Transaction details' : 'Income and expense summary', 82, y); y += 45;
      const rows = range.slice(0, 10); rows.forEach((item) => { ctx.fillStyle = '#17211E'; ctx.font = '16px "DM Sans", sans-serif'; ctx.fillText(`${format(new Date(`${item.date}T12:00:00`), 'MMM d')}  ·  ${item.merchant}`, 82, y); ctx.fillStyle = item.type === 'income' ? '#16704F' : '#17211E'; ctx.textAlign = 'right'; ctx.fillText(`${item.type === 'income' ? '+' : '−'}${money(item.amount)}`, 1158, y); ctx.textAlign = 'left'; y += 30; });
    }
    ctx.fillStyle = '#5F6B67'; ctx.font = '14px "DM Sans", sans-serif'; ctx.fillText('Generated from the transactions in your Finora account.', 82, 1680);
    const pdf = new jsPDF('p', 'mm', 'a4'); pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 210, 297); pdf.save(`finora-report-${format(new Date(), 'yyyy-MM-dd')}.pdf`); notify('PDF report downloaded');
  };
  const printReport = () => { setNotice('Print dialog opened. Use your browser’s print dialog to save this report.'); window.print(); };
  return <main className="page-content"><div className="page-heading"><div><h1>Reports</h1><p>A useful, print-ready view of your finances.</p></div><div className="heading-actions"><Button onClick={exportCsv}><Download size={14} />CSV</Button><Button variant="primary" onClick={exportPdf}><FileDown size={14} />Download PDF</Button></div></div>
    <div className="two-col" style={{ alignItems: 'start' }}><div className="card"><div className="card-header"><div><h2 className="card-title">Build a report</h2><p className="card-subtitle">Choose what you would like to review.</p></div><span className="stat-icon"><FileChartColumn size={16} /></span></div><div className="card-body"><div className="form-field"><label className="form-label" htmlFor="report-period">Reporting period</label><select className="select" style={{ width: '100%' }} id="report-period" value={period} onChange={(e) => setPeriod(e.target.value)}><option value="this-month">This month</option><option value="last-month">Last month</option><option value="3-months">Last 3 months</option><option value="6-months">Last 6 months</option><option value="all">All available data</option></select></div><div className="form-field"><label className="form-label" htmlFor="report-type">Report detail</label><select className="select" style={{ width: '100%' }} id="report-type" value={reportType} onChange={(e) => setReportType(e.target.value)}><option value="summary">Summary</option><option value="categories">Summary + category breakdown</option><option value="transactions">Detailed transaction list</option></select></div><div className="badge badge-info"><ReceiptText size={13} />{range.length} records · INR only</div>{notice && <p style={{ fontSize: 11, color: 'var(--primary)' }}>{notice}</p>}<div style={{ display: 'flex', gap: 8, marginTop: 18 }}><Button variant="primary" onClick={exportPdf}><FileDown size={14} />Download PDF</Button><Button onClick={printReport}><Printer size={14} />Print</Button></div></div></div>
      <div className="card" style={{ overflow: 'hidden' }}><div className="card-header"><div><h2 className="card-title">Report preview</h2><p className="card-subtitle">{titlePeriod} · Personal overview</p></div><span className="badge">Finora</span></div><div className="card-body" style={{ padding: 20 }}><div style={{ padding: '25px 22px', border: '1px solid var(--border)', borderRadius: 10, background: 'var(--bg)' }}><div className="brand" style={{ padding: 0, marginBottom: 24 }}><div className="brand-mark" style={{ width: 29, height: 29, borderRadius: 8 }}><span style={{ fontWeight: 700 }}>F</span></div><div className="brand-name" style={{ fontSize: 16 }}>finora<span>.</span></div></div><div className="section-kicker">Personal finance report</div><h2 className="serif" style={{ fontSize: 32, margin: '7px 0 2px' }}>{titlePeriod}</h2><div style={{ color: 'var(--muted)', fontSize: 10, marginBottom: 20 }}>Prepared {format(new Date(), 'MMMM d, yyyy')}</div><div className="three-col"><PreviewCard title="Income" value={money(summary.income, hidden)} /><PreviewCard title="Expenses" value={money(summary.expense, hidden)} /><PreviewCard title="Net savings" value={money(summary.savings, hidden)} /></div><h3 style={{ fontSize: 13, margin: '25px 0 10px' }}>Spending by category</h3>{categories.slice(0, 7).map((item, index) => <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 10 }}><span className="legend-dot" style={{ background: `var(--chart-${index + 1})` }} />{item.name}<strong className="num" style={{ marginLeft: 'auto' }}>{money(item.value, hidden)}</strong></div>)}{reportType === 'transactions' && <><h3 style={{ fontSize: 13, margin: '22px 0 8px' }}>Latest transactions</h3>{range.slice(0, 5).map((item) => <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid var(--border)', fontSize: 10 }}><span>{item.merchant} <small style={{ color: 'var(--muted)' }}>· {item.date}</small></span><strong className="num">{item.type === 'income' ? '+' : '−'}{money(item.amount, hidden)}</strong></div>)}</>}<div style={{ color: 'var(--muted)', fontSize: 9, marginTop: 21 }}>Generated from your Finora account data</div></div></div></div></div>
  </main>;
}
function PreviewCard({ title, value }: { title: string; value: string }) { return <div style={{ padding: 11, border: '1px solid var(--border)', borderRadius: 8, background: 'var(--surface)' }}><span style={{ fontSize: 9, color: 'var(--muted)' }}>{title}</span><strong className="num" style={{ display: 'block', marginTop: 5, fontSize: 14 }}>{value}</strong></div>; }
