import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, User, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function AdminLogin() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (login(username, password)) {
      showToast('Welcome back, Admin!', 'success');
      navigate('/admin/dashboard');
    } else {
      setError('Invalid credentials');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-6 relative overflow-hidden  border border-none">
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-orchid-200/60 blur-[120px] animate-glow-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full  bg-[#d6cdf5]/70 blur-[120px] animate-glow-pulse" style={{ animationDelay: '1.5s' }} />

      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="relative glass-strong rounded-3xl p-8 w-full max-w-md border"
      >
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-ink flex items-center justify-center text-page mx-auto mb-4 shadow-glow">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h1 className="font-display text-2xl font-bold text-ink">Admin Access</h1>
          <p className="text-sm text-muted mt-1">Sign in to manage your portfolio content</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-ink-soft mb-1.5">Username</label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
              <input required value={username} onChange={(e) => { setUsername(e.target.value); setError(''); }}
                className={inputCls + ' pl-11'} placeholder="admin" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-ink-soft mb-1.5">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
              <input required type="password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }}
                className={inputCls + ' pl-11'} placeholder="••••••••" />
            </div>
          </div>
          {error && (
            <motion.p initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className="text-sm text-rose-500 bg-rose-50 rounded-lg px-3 py-2">{error}</motion.p>
          )}
          <button type="submit" className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-ink text-page font-medium hover:shadow-glow transition-all">
            Sign In <ArrowRight className="w-4 h-4" />
          </button>
        </form>

    
        <a href="/" className="block mt-4 text-center text-sm text-muted hover:text-orchid-600 transition-colors">
          ← Back to portfolio
        </a>
      </motion.div>
    </div>
  );
}

const inputCls = 'field';
