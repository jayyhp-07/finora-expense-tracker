
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../AuthProvider';
import { Button } from '../ui';

export default function ProtectedRoute() {
  const { session, loading, dataLoading, dataError, retryDataLoad } = useAuth();

  if (loading || (session && dataLoading)) {
    return <div className="page-content">Loading your account…</div>;
  }
  if (!session) return <Navigate to="/login" replace />;
  if (dataError) {
    return <main className="not-found"><div><h1>Could not load your account data.</h1><p style={{ color: 'var(--muted)' }}>{dataError}</p><Button variant="primary" onClick={retryDataLoad}>Try again</Button></div></main>;
  }
  return <Outlet />;
}
