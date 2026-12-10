import { Link } from 'react-router-dom';

export default function VerifyEmailPage() {
  return (
    <div className="card auth-card">
      <a href="/">← Back to Home</a>
      <h1>Email verification</h1>
      <p>
        Email OTP verification is currently <b>optional / disabled</b> for this
        demo. New accounts can log in immediately after registration.
      </p>
      <p>
        <Link to="/login">
          <b>Continue to login</b>
        </Link>
      </p>
    </div>
  );
}
