
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function LoginPage() {
  const nav = useNavigate();
  const { login } = useAuth();

  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(false);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr('');

    if (!id.trim() || !pw) {
      setErr('Enter username/email and password.');
      return;
    }

    setLoading(true);

    try {
      await login(id.trim(), pw, remember);
      nav('/portal', { replace: true });
    } catch (error) {
      setErr(
        error instanceof Error
          ? error.message
          : 'Login failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <a href="/">← Back to Home</a>

      <h1>Log in</h1>

      <p>
        Welcome back to CWP Jobs — find a job that actually fits you
      </p>

      <form onSubmit={submit}>
        <label>Username or Email ID</label>

        <input
          value={id}
          onChange={(e) => setId(e.target.value)}
          placeholder="Username or Email ID"
          autoComplete="username"
        />

        <label>Password</label>

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type={show ? 'text' : 'password'}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="Password"
            autoComplete="current-password"
          />

          <button type="button" onClick={() => setShow(!show)}>
            {show ? 'Hide' : 'Show'}
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            margin: '12px 0',
          }}
        >
          <label>
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              style={{ width: 'auto' }}
            />
            Remember me
          </label>

          <Link to="/forgot-password">Forgot password?</Link>
        </div>

        {err && <div className="err">{err}</div>}

        <button className="btn-primary" disabled={loading}>
          {loading ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <button
        type="button"
        className="btn-primary"
        style={{
          background: '#fff',
          color: '#1A1A1A',
          border: '1px solid #EDE8E0',
          marginTop: 12,
        }}
        onClick={() =>
          alert('Google OAuth has not been configured yet.')
        }
      >
        Continue with Google
      </button>

      <button
        type="button"
        className="btn-primary"
        style={{
          background: '#fff',
          color: '#1A1A1A',
          border: '1px solid #EDE8E0',
          marginTop: 8,
        }}
        onClick={() =>
          alert('Phone OTP login has not been configured yet.')
        }
      >
        Login with Phone OTP
      </button>

      <hr />

      <p style={{ textAlign: 'center' }}>
        Don't have an account? <Link to="/register"><b>Sign up?</b></Link>
      </p>

      <p style={{ textAlign: 'center', fontSize: 13 }}>
        By logging in you agree to Terms / Privacy / DPDP.
      </p>
    </div>
  );
}
