import { supabase } from './supabase';
import { useAuth } from './AuthProvider';
import ProtectedRoute from './pages/ProtectedRoute';
import { Component, lazy, Suspense, useEffect, useMemo, useState, type ErrorInfo, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { addDays, format, startOfMonth, subMonths } from 'date-fns';
import { Activity, ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, BadgeIndianRupee, BarChart3, Bell, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Command, CreditCard, Download, Ellipsis, Eye, EyeOff, FileChartColumn, FileDown, Filter, Flag, Gauge, HandCoins, Home, Landmark, LayoutDashboard, Lightbulb, ListFilter, LogOut, Menu, MessageCircle, MoreHorizontal, Moon, PanelLeftClose, PanelLeftOpen, PieChart, Plus, Search, Settings, ShieldCheck, ShoppingBag, Sparkles, Sun, Target, TrendingDown, TrendingUp, Wallet, X, Zap } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, LineChart, Pie, PieChart as RePieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { categories, dateLabel, type Budget, type Goal, type Transaction, type TransactionType } from './data';
import { useFinora } from './store';
import { categoryBreakdown, inRange, money, monthlyBreakdown, paymentBreakdown, rangeBounds, signedMoney, suggestCategory, summarize, type DateRange } from './utils';
import { Button, Logo, Modal, notify, ToastViewport } from './ui';


const Auth = lazy(() => import('./pages/Auth'));
const AuthCallback = lazy(() => import('./pages/AuthCallback'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Transactions = lazy(() => import('./pages/Transactions'));
const Budgets = lazy(() => import('./pages/Budgets'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Assistant = lazy(() => import('./pages/Assistant'));
const Reports = lazy(() => import('./pages/Reports'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const Notifications = lazy(() => import('./pages/Notifications'));
const TransactionFormPage = lazy(() => import('./pages/TransactionFormPage'));

export const chartColors = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)'];
export const formatMoney = money;
export const formatDate = dateLabel;
export const summarizeTransactions = summarize;
export const categoryData = categoryBreakdown;
export const monthlyData = monthlyBreakdown;
export const paymentData = paymentBreakdown;
export const addRange = inRange;
export const dateRanges: { value: DateRange; label: string }[] = [{ value: 'this-month', label: 'This month' }, { value: 'last-month', label: 'Last month' }, { value: '3-months', label: 'Last 3 months' }, { value: '6-months', label: 'Last 6 months' }, { value: 'year', label: 'This year' }];

export function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { name?: string; value?: number; color?: string }[]; label?: string }) {
  const hidden = useFinora((state) => state.hideAmounts);
  if (!active || !payload?.length) return null;
  return <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 9, padding: '9px 11px', boxShadow: 'var(--shadow)', fontSize: 11 }}><strong style={{ display: 'block', marginBottom: 5 }}>{label}</strong>{payload.map((item) => <div key={item.name} style={{ color: item.color, display: 'flex', justifyContent: 'space-between', gap: 18 }}>{item.name}<b>{money(Number(item.value), hidden)}</b></div>)}</div>;
}

const navLinks = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/transactions', label: 'Transactions', icon: ArrowLeft },
  { to: '/app/budgets', label: 'Budgets & goals', icon: Target },
  { to: '/app/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/app/assistant', label: 'AI assistant', icon: Sparkles },
  { to: '/app/reports', label: 'Reports', icon: FileChartColumn },
];

function Layout({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [palette, setPalette] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [menu, setMenu] = useState<'profile' | 'notifications' | 'more' | null>(null);
  const { session } = useAuth();
  const userName = String(session?.user.user_metadata.full_name ?? session?.user.email?.split('@')[0] ?? 'Account');
  const initials = userName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('');
  const theme = useFinora((state) => state.theme);
  const setTheme = useFinora((state) => state.setTheme);
  const hideAmounts = useFinora((state) => state.hideAmounts);
  const toggleHideAmounts = useFinora((state) => state.toggleHideAmounts);
  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      notify(`Could not sign out: ${error.message}`);
      return;
    }
    navigate('/login', { replace: true });
  };
  const notificationsRead = useFinora((state) => state.notificationsRead);
  const markNotificationsRead = useFinora((state) => state.markNotificationsRead);
  const location = useLocation();
  const navigate = useNavigate();
  const pageName = navLinks.find((item) => item.to === location.pathname)?.label ?? (location.pathname.startsWith('/app/transaction') ? 'Transaction' : location.pathname.includes('settings') ? 'Settings' : 'Notifications');
  const commands = [{ label: 'Overview', to: '/app', icon: LayoutDashboard }, ...navLinks.slice(1).map(({ label, to, icon }) => ({ label, to, icon })), { label: 'Settings', to: '/app/settings', icon: Settings }, { label: 'Add a transaction', to: '/app/transactions?add=1', icon: Plus }];
  const filteredCommands = commands.filter((item) => item.label.toLowerCase().includes(paletteQuery.toLowerCase()));
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setPalette((current) => !current); setPaletteQuery(''); }
      if (event.key === 'Escape') { setPalette(false); setMenu(null); }
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
  useEffect(() => {
    if (!palette) return;
    const input = document.getElementById('command-input'); input?.focus();
  }, [palette]);
  const go = (to: string) => { setPalette(false); setMenu(null); navigate(to); };
  return <div className="app-shell">
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <Link to="/app" className="brand"><Logo compact />{!collapsed && <><div className="brand-name">finora<span>.</span></div></>}</Link>
      <div className="sidebar-label">Workspace</div>
      <nav className="nav-list" aria-label="Main navigation">{navLinks.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} title={collapsed ? label : undefined}><Icon size={17} strokeWidth={1.8} /><span className="nav-text">{label}</span></NavLink>)}</nav>
      <div className="sidebar-bottom">
        <div className="sidebar-label">Preferences</div>
        <NavLink to="/app/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}><Settings size={17} strokeWidth={1.8} /><span className="nav-text">Settings</span></NavLink>
        <div className="sidebar-profile"><div className="avatar">{initials}</div><div className="profile-copy"><strong>{userName}</strong><span>{session?.user.email}</span></div><button className="icon-button sidebar-bottom-copy" onClick={() => go('/app/settings')} title="Open profile settings"><MoreHorizontal size={17} /></button></div>
      </div>
      <button onClick={() => setCollapsed(!collapsed)} className="icon-button desktop-only" style={{ position: 'absolute', right: -14, top: 78, background: 'var(--surface)', border: '1px solid var(--border)', width: 28, height: 28 }} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{collapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}</button>
    </aside>
    <div className="main-area">
      <header className="topbar">
        <div className="topbar-title">{pageName}</div>
        <button className="search-trigger" onClick={() => { setPalette(true); setPaletteQuery(''); }} aria-label="Open command search"><Search size={15} /><span>Search or jump to...</span><kbd className="shortcut">⌘ K</kbd></button>
        <div className="topbar-actions">
          <button className="icon-button desktop-only" onClick={() => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle color theme" title={`Switch to ${document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'} theme`}>{document.documentElement.dataset.theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}</button>
          <button className={`icon-button hide-amounts ${hideAmounts ? 'active' : ''}`} onClick={toggleHideAmounts} aria-label={hideAmounts ? 'Show amounts' : 'Hide amounts'} title={hideAmounts ? 'Show amounts' : 'Hide amounts'}>{hideAmounts ? <EyeOff size={17} /> : <Eye size={17} />}</button>
          <button className="button button-primary" onClick={() => go('/app/transactions?add=1')}><Plus size={16} />Add transaction</button>
          <div style={{ position: 'relative' }}><button className="icon-button" onClick={() => setMenu(menu === 'notifications' ? null : 'notifications')} aria-label="Notifications"><Bell size={17} />{!notificationsRead && <span style={{ position: 'absolute', right: 7, top: 7, width: 6, height: 6, borderRadius: '50%', background: 'var(--expense)', border: '1px solid var(--surface)' }} />}</button>{menu === 'notifications' && <div className="dropdown"><div style={{ padding: '7px 9px 10px', fontWeight: 700 }}>Notifications</div><div className="dropdown-separator" /><button className="dropdown-item" onClick={() => go('/app/notifications')}><Lightbulb size={15} />One larger-than-usual expense to review</button><button className="dropdown-item" onClick={() => go('/app/notifications')}><Target size={15} />Dining budget is near its monthly limit</button><div className="dropdown-separator" /><button className="dropdown-item" onClick={() => { markNotificationsRead(); setMenu(null); notify('Notifications marked as read'); }}><Check size={15} />Mark all as read</button></div>}</div>
          <div style={{ position: 'relative' }}><button className="avatar" onClick={() => setMenu(menu === 'profile' ? null : 'profile')} aria-label="Open profile menu">{initials}</button>{menu === 'profile' && <div className="dropdown" style={{ width: 210 }}><div style={{ padding: '8px 9px' }}><strong>{userName}</strong><div style={{ fontSize: 10, color: 'var(--muted)' }}>{session?.user.email}</div></div><div className="dropdown-separator" /><button className="dropdown-item" onClick={() => go('/app/settings')}><Settings size={15} />Profile & settings</button><button className="dropdown-item" onClick={() => { void handleLogout(); }}><LogOut size={15} />Log out</button></div>}</div>
        </div>
      </header>
      {children}
    </div>
    <nav className="mobile-nav" aria-label="Mobile navigation">
      <NavLink to="/app" end className={({ isActive }) => isActive ? 'active' : ''}><Home size={18} /><span>Home</span></NavLink>
      <NavLink to="/app/transactions" className={({ isActive }) => isActive ? 'active' : ''}><ArrowLeft size={18} /><span>Activity</span></NavLink>
      <button className="mobile-add" onClick={() => go('/app/transactions?add=1')} aria-label="Add transaction"><Plus size={22} /></button>
      <NavLink to="/app/analytics" className={({ isActive }) => isActive ? 'active' : ''}><BarChart3 size={18} /><span>Insights</span></NavLink>
      <button onClick={() => setMenu(menu === 'more' ? null : 'more')}><MoreHorizontal size={19} /><span>More</span></button>
    </nav>
    {menu === 'more' && <div className="dropdown" style={{ position: 'fixed', bottom: 76, top: 'auto', right: 12, zIndex: 50 }}><button className="dropdown-item" onClick={() => go('/app/budgets')}><Target size={15} />Budgets & goals</button><button className="dropdown-item" onClick={() => go('/app/assistant')}><Sparkles size={15} />AI assistant</button><button className="dropdown-item" onClick={() => go('/app/reports')}><FileChartColumn size={15} />Reports</button><button className="dropdown-item" onClick={() => go('/app/notifications')}><Bell size={15} />Notifications</button><button className="dropdown-item" onClick={() => go('/app/settings')}><Settings size={15} />Settings</button></div>}
    {palette && <div className="command-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setPalette(false); }}><div className="command-box"><input id="command-input" className="command-input" placeholder="Search pages and actions..." value={paletteQuery} onChange={(e) => setPaletteQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && filteredCommands[0]) go(filteredCommands[0].to); }} /><div className="command-results"><small>Navigate</small>{filteredCommands.map(({ label, to, icon: Icon }) => <button key={to} onClick={() => go(to)}><Icon size={16} />{label}<ArrowRight size={14} style={{ marginLeft: 'auto', color: 'var(--subtle)' }} /></button>)}{filteredCommands.length === 0 && <div style={{ padding: 12, color: 'var(--muted)' }}>No matching commands.</div>}</div></div></div>}
  </div>;
}

function App() {
  const theme = useFinora((state) => state.theme);
  const { session, loading, passwordRecovery } = useAuth();
  const authenticated = Boolean(session);
  useEffect(() => {
    const applyTheme = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      document.documentElement.dataset.theme = theme === 'system' ? prefersDark ? 'dark' : 'light' : theme;
    };
    applyTheme();
    const media = window.matchMedia('(prefers-color-scheme: dark)'); media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [theme]);
  return <><AppErrorBoundary><Suspense fallback={<div className="page-content"><div className="skeleton" style={{ height: 30, width: 220, marginBottom: 24 }} /><div className="stat-grid">{[1, 2, 3, 4].map((n) => <div className="card skeleton" style={{ height: 135 }} key={n} />)}</div></div>}><Routes>
  <Route
    path="/"
    element={
      loading ? <div className="page-content">Loading…</div> :
      <Navigate to={authenticated ? '/app' : '/login'} replace />
    }
  />

  <Route
    path="/login"
    element={
      loading ? <div className="page-content">Loading…</div> :
      passwordRecovery ? <Auth mode="update-password" /> :
      authenticated ? <Navigate to="/app" replace /> :
      <Auth mode="login" />
    }
  />

  <Route
    path="/signup"
    element={
      loading ? <div className="page-content">Loading…</div> :
      authenticated ? <Navigate to="/app" replace /> :
      <Auth mode="signup" />
    }
  />

  <Route
    path="/forgot-password"
    element={<Auth mode="forgot" />}
  />

  <Route path="/auth/callback" element={<AuthCallback />} />

  <Route element={<ProtectedRoute />}>
    <Route path="/app" element={<Layout><Dashboard /></Layout>} />
    <Route path="/app/transactions" element={<Layout><Transactions /></Layout>} />
    <Route path="/app/transaction/new" element={<Layout><TransactionFormPage /></Layout>} />
    <Route path="/app/transaction/:id" element={<Layout><TransactionFormPage /></Layout>} />
    <Route path="/app/budgets" element={<Layout><Budgets /></Layout>} />
    <Route path="/app/analytics" element={<Layout><Analytics /></Layout>} />
    <Route path="/app/assistant" element={<Layout><Assistant /></Layout>} />
    <Route path="/app/reports" element={<Layout><Reports /></Layout>} />
    <Route path="/app/settings" element={<Layout><SettingsPage /></Layout>} />
    <Route path="/app/notifications" element={<Layout><Notifications /></Layout>} />
    <Route path="/app/*" element={<NotFound />} />
  </Route>

  <Route path="/error" element={<ErrorScreen />} />
  <Route path="*" element={<NotFound />} />
</Routes></Suspense></AppErrorBoundary><ToastViewport /></>;
}


class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Unhandled application rendering error', error, info); }
  render() { return this.state.hasError ? <ErrorScreen onRetry={() => this.setState({ hasError: false })} /> : this.props.children; }
}

function ErrorScreen({ onRetry }: { onRetry?: () => void }) {
  return <main className="not-found"><div><div className="empty-icon"><CircleHelp size={20} /></div><h1 style={{ fontSize: 24, margin: '0 0 7px' }}>We hit a small snag.</h1><p style={{ color: 'var(--muted)', margin: '0 auto 17px', maxWidth: 350 }}>Your account data has not been changed. Try again, or return to your overview.</p><div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}><Button onClick={() => onRetry ? onRetry() : window.location.reload()}>Try again</Button><Link to="/app" className="button button-primary">Back to overview</Link></div></div></main>;
}

function NotFound() {
  return <main className="not-found"><div><div className="not-found-code">404</div><h1 style={{ fontSize: 22, margin: '12px 0 6px' }}>This page wandered off.</h1><p style={{ color: 'var(--muted)', margin: '0 0 18px' }}>The link may be old, or the page may have moved.</p><div style={{ display: 'flex', justifyContent: 'center', gap: 8 }}><Link className="button button-primary" to="/app">Go to overview <ArrowRight size={14} /></Link><Link className="button" to="/">Finora home</Link></div></div></main>;
}

export default App;
