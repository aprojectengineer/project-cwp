
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { validateEmail } from '../security/security';

const RESERVED = ['admin', 'cwp', 'support', 'help', 'chief', 'root'];

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export default function RegisterPage() {
  const nav = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [terms, setTerms] = useState(false);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr('');

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[a-z0-9_.]{3,20}$/.test(normalizedUsername)) {
      setErr('Username must be 3–20 characters: a-z, 0-9, _ or .');
      return;
    }

    if (RESERVED.includes(normalizedUsername)) {
      setErr('This username is reserved.');
      return;
    }

    if (!validateEmail(normalizedEmail)) {
      setErr('Please enter a valid email address.');
      return;
    }

    if (
      pw.length < 8 ||
      !/[A-Z]/.test(pw) ||
      !/[0-9]/.test(pw) ||
      !/[^A-Za-z0-9]/.test(pw)
    ) {
      setErr('Password must contain at least 8 characters, an uppercase letter, a number and a special character.');
      return;
    }

    if (pw !== confirm) {
      setErr('Passwords do not match.');
      return;
    }

    if (!terms) {
      setErr('Please agree to the Terms, Privacy Policy and DPDP terms.');
      return;
    }

    setLoading(true);

    try {
      const csrfResponse = await fetch(`${API_BASE}/api/csrf-token`, {
        credentials: 'include',
        cache: 'no-store',
      });

      if (!csrfResponse.ok) {
        throw new Error(`CSRF request failed (${csrfResponse.status}).`);
      }

      const csrf = await csrfResponse.json();

      if (!csrf.csrfToken) {
        throw new Error('CSRF token was not returned by the server.');
      }

      const response = await fetch(`${API_BASE}/api/auth/register`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrf.csrfToken,
        },
        body: JSON.stringify({
          username: normalizedUsername,
          email: normalizedEmail,
          password: pw,
          role: 'seeker',
        }),
      });

      const responseText = await response.text();

      if (!response.ok) {
        throw new Error(
          `Registration API returned ${response.status}: ${responseText}`
        );
      }

      nav("/login", { replace: true, state: { message: "Account created. You can log in now." } });
    } catch (error) {
      console.error('Registration error:', error);

      setErr(
        error instanceof Error
          ? error.message
          : 'An unexpected registration error occurred.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card auth-card">
      <a href="/">← Back to Home</a>

      <h1>Create account</h1>

      <p>
        Job Seeker account — staff roles are invite-only.
        No one can register as Chief Admin.
      </p>

      <form onSubmit={submit}>
        <label>Username</label>

        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="e.g. raju_kochi"
          required
        />

        <label>Email ID</label>

        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
        />

        <label>Password</label>

        <input
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          placeholder="Min 8, upper, number, special"
          required
        />

        <label>Confirm Password</label>

        <input
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="Repeat password"
          required
        />

        <label>
          <input
            type="checkbox"
            checked={terms}
            onChange={(e) => setTerms(e.target.checked)}
            style={{ width: 'auto' }}
          />
          I agree to Terms / Privacy / DPDP
        </label>

        {err && <div className="err">{err}</div>}

        <button className="btn-primary" type="submit" disabled={loading}>
          {loading ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <hr />

      <p style={{ textAlign: 'center' }}>
        Already have an account? <Link to="/login"><b>Log in</b></Link>
      </p>

      <p style={{ textAlign: 'center' }}>
        <Link to="/forgot-password">Forgot password?</Link>
      </p>
    </div>
  );
}
