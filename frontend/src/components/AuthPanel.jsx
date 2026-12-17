import { useState } from 'react';
import { apiRequest, saveSession } from '../services/api.js';

export default function AuthPanel({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');

    try {
      if (mode === 'register') {
        await apiRequest('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password }),
        });
        setMode('login');
        setPassword('');
        setMessage('Account created. Sign in to manage student records.');
        return;
      }

      const session = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      saveSession(session);
      setPassword('');
      onAuthenticated();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel auth-panel" aria-labelledby="auth-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">{mode === 'login' ? 'WELCOME BACK' : 'GET STARTED'}</p>
          <h2 id="auth-heading">{mode === 'login' ? 'Sign in' : 'Create an account'}</h2>
        </div>
      </div>
      <form className="stack-form" onSubmit={submit}>
        {mode === 'register' && (
          <label>
            Full name
            <input
              autoComplete="name"
              maxLength={100}
              onChange={(event) => setName(event.target.value)}
              required
              value={name}
            />
          </label>
        )}
        <label>
          Email
          <input
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
        </label>
        <label>
          Password
          <input
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            minLength={8}
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
        </label>
        {error && <p className="form-message error-message" role="alert">{error}</p>}
        {message && <p className="form-message success-message" role="status">{message}</p>}
        <button className="button primary-button full-button" disabled={busy} type="submit">
          {busy ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
      </form>
      <p className="auth-switch">
        {mode === 'login' ? 'New here?' : 'Already registered?'}{' '}
        <button
          className="text-button"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setError('');
            setMessage('');
          }}
          type="button"
        >
          {mode === 'login' ? 'Create an account' : 'Sign in'}
        </button>
      </p>
      <p className="muted small-copy">Only signed-in users can add, edit, or delete records.</p>
    </section>
  );
}
