import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Bot, Check, Copy, Lightbulb, MessageCircle, Plus, Send, Sparkles, Square, TrendingUp, Wallet } from 'lucide-react';
import { useAuth } from '../AuthProvider';
import { useFinora } from '../store';
import { answerFromTransactions, categoryBreakdown, money, summarize } from '../utils';
import { Button, notify } from '../ui';

type Message = { id: string; role: 'user' | 'assistant'; text: string; time: string };
type Chat = { id: string; title: string; messages: Message[] };
const suggested = ['Where did I spend the most this month?', 'Are there any unusual expenses?', 'How can I save more next month?'];
const time = () => new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(new Date());
export default function Assistant() {
  const { session } = useAuth();
  const userName = String(session?.user.user_metadata.full_name ?? session?.user.email?.split('@')[0] ?? 'there');
  const initials = userName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('');
  const transactions = useFinora((state) => state.transactions);
  const hidden = useFinora((state) => state.hideAmounts);
  const [chats, setChats] = useState<Chat[]>([{ id: 'welcome', title: 'Your money this month', messages: [{ id: 'welcome-message', role: 'assistant', text: `Hi ${userName}. I can help you review your recorded transactions. Ask about spending, income, categories, larger expenses, or saving ideas.`, time: time() }] }]);
  const [activeId, setActiveId] = useState('welcome');
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const [streamText, setStreamText] = useState('');
  const timer = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const activeChat = chats.find((chat) => chat.id === activeId) ?? chats[0];
  const summary = summarize(transactions, 'this-month');
  const topCategories = categoryBreakdown(summary.filtered).slice(0, 3);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [activeChat?.messages, typing, streamText]);
  useEffect(() => () => { if (timer.current) window.clearInterval(timer.current); }, []);
  const startNewChat = () => { const chat = { id: crypto.randomUUID(), title: 'New conversation', messages: [] as Message[] }; setChats((items) => [chat, ...items]); setActiveId(chat.id); setDraft(''); };
  const send = (text = draft) => {
    const question = text.trim(); if (!question || typing) return;
    const userMessage: Message = { id: crypto.randomUUID(), role: 'user', text: question, time: time() };
    const response = answerFromTransactions(question, transactions);
    const reply: Message = { id: crypto.randomUUID(), role: 'assistant', text: response, time: time() };
    setChats((items) => items.map((chat) => chat.id === activeId ? { ...chat, title: chat.messages.length ? chat.title : question.length > 28 ? `${question.slice(0, 28)}…` : question, messages: [...chat.messages, userMessage] } : chat));
    setDraft(''); setTyping(true); setStreamText('');
    let index = 0;
    timer.current = window.setInterval(() => {
      index += Math.max(2, Math.ceil(response.length / 45)); setStreamText(response.slice(0, index));
      if (index >= response.length) { if (timer.current) window.clearInterval(timer.current); timer.current = null; setTyping(false); setStreamText(''); setChats((items) => items.map((chat) => chat.id === activeId ? { ...chat, messages: [...chat.messages, reply] } : chat)); }
    }, 28);
  };
  const stop = () => { if (timer.current) window.clearInterval(timer.current); timer.current = null; if (streamText) setChats((items) => items.map((chat) => chat.id === activeId ? { ...chat, messages: [...chat.messages, { id: crypto.randomUUID(), role: 'assistant', text: streamText, time: time() }] } : chat)); setTyping(false); setStreamText(''); };
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); notify('Reply copied to clipboard'); } catch { notify('Clipboard access is unavailable in this browser'); } };
  return <main className="page-content"><div className="page-heading"><div><h1>AI financial assistant</h1><p>Grounded in your recorded transactions.</p></div><div className="heading-actions"><span className="demo-pill"><Sparkles size={11} />Finora insights</span></div></div>
    <div className="card chat-shell"><aside className="chat-sidebar"><Button variant="primary" style={{ width: '100%', marginBottom: 15 }} onClick={startNewChat}><Plus size={14} />New chat</Button><div className="sidebar-label" style={{ padding: '0 7px' }}>Recent conversations</div><div style={{ display: 'grid', gap: 4 }}>{chats.map((chat) => <button key={chat.id} className="dropdown-item" style={{ background: activeId === chat.id ? 'var(--surface)' : undefined, minHeight: 40 }} onClick={() => setActiveId(chat.id)}><MessageCircle size={14} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{chat.title}</span></button>)}</div><div style={{ marginTop: 22, padding: 11, borderRadius: 9, background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--muted)', fontSize: 10, lineHeight: 1.6 }}><ShieldNote />Suggestions are not professional financial advice.</div></aside>
      <section className="chat-main"><div className="chat-messages" aria-live="polite">{activeChat?.messages.length === 0 && <div style={{ margin: 'auto', textAlign: 'center', maxWidth: 430 }}><div className="empty-icon"><Sparkles size={21} /></div><h2 style={{ margin: '0 0 7px', fontSize: 19 }}>A clearer picture starts with a question.</h2><p style={{ color: 'var(--muted)', fontSize: 12, margin: '0 0 20px' }}>I’ll use your recorded transactions to provide specific, practical answers.</p><div style={{ display: 'grid', gap: 7 }}>{suggested.map((question) => <button key={question} className="chat-suggestion" onClick={() => send(question)}>{question}<ArrowRight size={13} style={{ float: 'right' }} /></button>)}</div></div>}
        {activeChat?.messages.map((message) => <div key={message.id} className={`chat-message ${message.role}`}><div className="avatar" style={{ width: 30, height: 30, background: message.role === 'assistant' ? 'var(--primary-soft)' : undefined, color: message.role === 'assistant' ? 'var(--primary)' : undefined }}>{message.role === 'assistant' ? <Sparkles size={15} /> : initials}</div><div style={{ minWidth: 0 }}><div className="chat-bubble">{message.text}{message.role === 'assistant' && <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}><button className="icon-button" style={{ width: 27, height: 27 }} aria-label="Copy assistant reply" onClick={() => copy(message.text)}><Copy size={13} /></button></div>}</div><div style={{ fontSize: 9, color: 'var(--subtle)', marginTop: 4 }}>{message.time}</div></div></div>)}
        {typing && <div className="chat-message"><div className="avatar" style={{ width: 30, height: 30, background: 'var(--primary-soft)', color: 'var(--primary)' }}><Sparkles size={15} /></div><div className="chat-bubble">{streamText || <span style={{ color: 'var(--muted)' }}>Finora is reviewing your account data…</span>}{streamText && <span className="typing-caret">▍</span>}</div></div>}
        <div ref={bottomRef} /></div>
        <div className="chat-composer"><div style={{ display: 'flex', gap: 6, overflow: 'auto', marginBottom: 8 }}>{suggested.map((question) => <button className="chat-suggestion" key={question} onClick={() => send(question)} style={{ whiteSpace: 'nowrap' }}>{question}</button>)}</div><form className="chat-composer-inner" onSubmit={(event) => { event.preventDefault(); send(); }}><input aria-label="Ask Finora a question" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about your spending or income..." /><button type="submit" className="button button-primary" disabled={!draft.trim() || typing} aria-label="Send message"><Send size={15} /></button>{typing && <button type="button" className="button" onClick={stop} aria-label="Stop reply"><Square size={13} />Stop</button>}</form><div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 7, color: 'var(--subtle)', fontSize: 9 }}><span>Answers are based on your account data.</span><span>Not professional financial advice.</span></div></div>
      </section></div>
    <div className="two-col" style={{ marginTop: 14 }}><div className="card"><div className="card-header"><div><div className="ai-kicker"><Lightbulb size={14} />SPENDING SNAPSHOT</div><h2 className="card-title">This month in brief</h2></div></div><div className="card-body" style={{ paddingTop: 0 }}><div className="three-col"><Mini label="Income" value={money(summary.income, hidden)} /><Mini label="Expenses" value={money(summary.expense, hidden)} /><Mini label="Net savings" value={money(summary.savings, hidden)} /></div><div style={{ marginTop: 14, fontSize: 10, color: 'var(--muted)' }}>Top categories: {topCategories.map((item) => `${item.name} (${money(item.value, hidden)})`).join(' · ') || 'No data yet'}</div><button className="chat-suggestion" style={{ marginTop: 12, width: '100%' }} onClick={() => send('Estimate my expenses for next month')}>View a next-month estimate <ArrowRight size={13} style={{ float: 'right' }} /></button></div></div><div className="card"><div className="card-header"><div><h2 className="card-title">About this assistant</h2><p className="card-subtitle">Insights grounded in your data.</p></div></div><div className="card-body" style={{ paddingTop: 0, fontSize: 11, color: 'var(--muted)', lineHeight: 1.7 }}>Finora can summarize recorded expenses, compare income and spending, identify larger expenses, estimate next month from recent averages, and suggest simple reviews. Estimates are backward-looking and are not professional financial advice. It cannot access your bank.</div></div></div>
  </main>;
}
function Mini({ label, value }: { label: string; value: string }) { return <div style={{ padding: 10, background: 'var(--surface-2)', borderRadius: 8 }}><small style={{ color: 'var(--muted)' }}>{label}</small><strong className="num" style={{ display: 'block', fontSize: 15, marginTop: 4 }}>{value}</strong></div>; }
function ShieldNote() { return <span><Check size={12} style={{ verticalAlign: 'middle', color: 'var(--primary)', marginRight: 4 }} />Not professional financial advice.</span>; }
