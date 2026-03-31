import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { authAPI } from '../api';

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #0f2817 0%, #1a472a 100%)'
  },
  card: {
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: 16,
    padding: '40px 36px',
    width: '100%',
    maxWidth: 380,
    backdropFilter: 'blur(10px)'
  },
  title: {
    textAlign: 'center',
    fontSize: 28,
    fontWeight: 700,
    marginBottom: 8,
    color: '#f5c842'
  },
  subtitle: {
    textAlign: 'center',
    fontSize: 14,
    color: '#9ab',
    marginBottom: 32
  },
  tabs: {
    display: 'flex',
    marginBottom: 24,
    borderRadius: 8,
    overflow: 'hidden',
    border: '1px solid rgba(255,255,255,0.1)'
  },
  tab: (active) => ({
    flex: 1,
    padding: '10px 0',
    textAlign: 'center',
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 600,
    transition: 'all 0.2s',
    background: active ? '#1a7a3e' : 'transparent',
    color: active ? '#fff' : '#9ab',
    border: 'none',
    outline: 'none'
  }),
  label: {
    display: 'block',
    fontSize: 12,
    color: '#9ab',
    marginBottom: 6,
    fontWeight: 500
  },
  input: {
    width: '100%',
    padding: '10px 14px',
    background: 'rgba(255,255,255,0.07)',
    border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: 8,
    color: '#fff',
    fontSize: 15,
    outline: 'none',
    marginBottom: 16,
    transition: 'border-color 0.2s'
  },
  btn: {
    width: '100%',
    padding: '12px',
    background: 'linear-gradient(90deg, #1a7a3e, #22a050)',
    border: 'none',
    borderRadius: 8,
    color: '#fff',
    fontSize: 15,
    fontWeight: 700,
    cursor: 'pointer',
    marginTop: 4,
    letterSpacing: 0.5
  },
  error: {
    background: 'rgba(220,60,60,0.15)',
    border: '1px solid rgba(220,60,60,0.4)',
    borderRadius: 8,
    padding: '10px 14px',
    color: '#f88',
    fontSize: 13,
    marginBottom: 16
  }
};

export default function Login() {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let res;
      if (mode === 'login') {
        res = await authAPI.login(username.trim(), password);
      } else {
        res = await authAPI.register(username.trim(), password);
      }
      login(res.data.user, res.data.token);
      navigate('/lobby');
    } catch (err) {
      setError(err.response?.data?.error || 'Network error, please retry');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.title}>🃏 Texas Hold'em</div>
        <div style={styles.subtitle}>虚拟筹码 · 好友对战</div>

        <div style={styles.tabs}>
          <button style={styles.tab(mode === 'login')} onClick={() => setMode('login')}>登录</button>
          <button style={styles.tab(mode === 'register')} onClick={() => setMode('register')}>注册</button>
        </div>

        <form onSubmit={handleSubmit}>
          {error && <div style={styles.error}>{error}</div>}
          <label style={styles.label}>用户名</label>
          <input
            style={styles.input}
            type="text"
            placeholder="2-20 个字符"
            value={username}
            onChange={e => setUsername(e.target.value)}
            required
            autoComplete="username"
          />
          <label style={styles.label}>密码</label>
          <input
            style={styles.input}
            type="password"
            placeholder={mode === 'register' ? '至少 6 位' : ''}
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
          <button style={styles.btn} type="submit" disabled={loading}>
            {loading ? '请稍候...' : mode === 'login' ? '登录' : '注册'}
          </button>
        </form>
      </div>
    </div>
  );
}
