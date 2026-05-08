import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { GraduationCap, Shield, BookOpen, Eye } from 'lucide-react';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@gradebank.edu', password: 'admin123', icon: Shield, desc: 'Full access' },
  { label: 'Instructor', email: 'johnson@gradebank.edu', password: 'instructor123', icon: BookOpen, desc: 'Manage courses & grades' },
  { label: 'Viewer', email: 'viewer@gradebank.edu', password: 'viewer123', icon: Eye, desc: 'Read-only access' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      window.location.href = '/';
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (account) => {
    setError('');
    setLoading(true);
    try {
      await login(account.email, account.password);
      window.location.href = '/';
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card animate-in">
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div className="sidebar-logo-icon" style={{ width: 56, height: 56, fontSize: 22, margin: '0 auto 16px', borderRadius: 14 }}>
            <GraduationCap size={28} />
          </div>
        </div>
        <h1>Grade Bank Tracker</h1>
        <p className="login-subtitle">Sign in to manage academic grades</p>
        {error && <div className="login-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter email" required />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input className="form-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" required />
          </div>
          <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: '100%', justifyContent: 'center', marginTop: 8, padding: '12px 18px' }}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: 28 }}>
          <div style={{ textAlign: 'center', fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 }}>Quick Demo Login</div>
          <div style={{ display: 'flex', gap: 10 }}>
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.label}
                className="btn btn-secondary"
                onClick={() => quickLogin(acc)}
                disabled={loading}
                style={{ flex: 1, flexDirection: 'column', alignItems: 'center', padding: '14px 8px', gap: 6 }}
              >
                <acc.icon size={20} style={{ color: 'var(--accent-primary)' }} />
                <span style={{ fontWeight: 700, fontSize: 13 }}>{acc.label}</span>
                <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 400 }}>{acc.desc}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
