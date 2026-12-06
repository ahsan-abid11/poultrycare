import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { isAuthenticated, setAuth } from '../auth';
import { API_BASE } from '../api';

const API_URL = `${API_BASE}/api/auth/login`;

export default function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated()) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('Enter username and password.');
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');

      setAuth(data);
      toast.success(`Welcome, ${data.user?.name || data.user?.username || 'User'}`);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 font-sans antialiased overflow-hidden bg-[#16141f]">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-28 -left-20 w-[420px] h-[420px] rounded-full bg-indigo-600/20 blur-3xl" />
        <div className="absolute -bottom-32 -right-16 w-[460px] h-[460px] rounded-full bg-indigo-500/15 blur-3xl" />
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage: 'radial-gradient(circle, rgba(148,112,245,0.28) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
        />
      </div>

      <div className="relative w-full max-w-md">
        <div className="rounded-2xl border border-white/10 bg-[#221f2e]/90 backdrop-blur-md shadow-2xl shadow-black/40 overflow-hidden">
          <div className="h-1 w-full bg-indigo-500" />

          <div className="p-8">
            <div className="flex flex-col items-center mb-7 text-center">
              <img
                src="/logo.png"
                alt="Ansari Birds & Poultry Care"
                className="w-36 h-36 object-contain mb-4"
              />
              <h1 className="text-base font-extrabold text-white tracking-wide">
                ANSARI BIRDS &amp; POULTRY CARE
              </h1>
              <p className="text-sm text-slate-400 mt-1.5">Sign in to your account</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wide">
                  Username
                </label>
                <input
                  type="text"
                  autoFocus
                  autoComplete="username"
                  className="w-full rounded-lg border border-white/10 bg-[#16141f] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 shadow-inner focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-50"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  disabled={loading}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wide">
                  Password
                </label>
                <input
                  type="password"
                  autoComplete="current-password"
                  className="w-full rounded-lg border border-white/10 bg-[#16141f] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 shadow-inner focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-50"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  disabled={loading}
                />
              </div>

              {error && (
                <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-400/20 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 px-4 py-2.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-semibold shadow-lg shadow-indigo-900/40 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
