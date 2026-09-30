import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { User, Mail, ArrowRight, CheckCircle2, Circle, IdCard } from "lucide-react";
import { registerUser, errorMessage, homePathFor } from "../services/api.js";
import PasswordInput, { passwordChecks, passwordStrength } from "../components/PasswordInput.jsx";
import AuthShell from "../components/AuthShell.jsx";

// Same rule as the server (auth.py)
const USERNAME_RE = /^[A-Za-z0-9_.-]{3,30}$/;

export default function Register() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const checks = passwordChecks(password);
  const strength = passwordStrength(password);
  const usernameOk = USERNAME_RE.test(username.trim());
  const passwordOk = checks.every((c) => c.ok);
  const confirmOk = confirm.length > 0 && confirm === password;
  const canSubmit = usernameOk && email.trim() && passwordOk && confirmOk && !loading;

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError("");
    setLoading(true);
    try {
      const data = await registerUser({
        username: username.trim(),
        email: email.trim(),
        password,
        full_name: fullName.trim(),
      });
      navigate(homePathFor(data?.user));
      window.location.reload();
    } catch (err) {
      setError(errorMessage(err, "Registration failed. Please check your details."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-form-card animate-fade-in">
        <div className="auth-form-head">
          <h1>Create your account</h1>
          <p>Free to start. Ask your first question in under a minute.</p>
        </div>

        {error && <div className="auth-error-banner">{error}</div>}

        <form onSubmit={handleRegister} className="auth-form" noValidate>
          <div className="auth-field-group">
            <label htmlFor="reg-fullname">
              Full name <span className="auth-optional">(optional)</span>
            </label>
            <div className="auth-input-wrap">
              <IdCard size={17} className="auth-field-icon" />
              <input id="reg-fullname" type="text" value={fullName} maxLength={80}
                onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Nimali Perera" autoComplete="name" />
            </div>
          </div>

          <div className="auth-field-group">
            <label htmlFor="reg-username">Username</label>
            <div className="auth-input-wrap">
              <User size={17} className="auth-field-icon" />
              <input id="reg-username" type="text" required value={username} maxLength={30}
                onChange={(e) => setUsername(e.target.value)} placeholder="e.g. nimali_p" autoComplete="username"
                className={username && !usernameOk ? "auth-input-invalid" : ""} />
            </div>
            {username && !usernameOk && (
              <div className="auth-hint auth-hint-error">3–30 characters: letters, numbers, dot, dash or underscore (no spaces).</div>
            )}
          </div>

          <div className="auth-field-group">
            <label htmlFor="reg-email">Email address</label>
            <div className="auth-input-wrap">
              <Mail size={17} className="auth-field-icon" />
              <input id="reg-email" type="email" required value={email}
                onChange={(e) => setEmail(e.target.value)} placeholder="e.g. nimali@health.lk" autoComplete="email" />
            </div>
          </div>

          <div className="auth-field-group">
            <label htmlFor="reg-password">Password</label>
            <PasswordInput id="reg-password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password" autoComplete="new-password" />
            {password && (
              <div className="auth-strength" aria-live="polite">
                <div className="auth-strength-bars">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <span key={i} style={{ background: i <= strength.score ? strength.color : undefined }} />
                  ))}
                </div>
                <span className="auth-strength-label" style={{ color: strength.color }}>{strength.label}</span>
              </div>
            )}
            <ul className="auth-checklist">
              {checks.map((c) => (
                <li key={c.label} className={c.ok ? "ok" : ""}>
                  {c.ok ? <CheckCircle2 size={13} /> : <Circle size={13} />} {c.label}
                </li>
              ))}
            </ul>
          </div>

          <div className="auth-field-group">
            <label htmlFor="reg-confirm">Confirm password</label>
            <PasswordInput id="reg-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)}
              placeholder="Type the password again" autoComplete="new-password" invalid={confirm.length > 0 && !confirmOk} />
            {confirm.length > 0 && (
              <div className={`auth-hint ${confirmOk ? "auth-hint-ok" : "auth-hint-error"}`}>
                {confirmOk ? "Passwords match" : "Passwords do not match"}
              </div>
            )}
          </div>

          <button type="submit" className="btn btn-primary btn-lg auth-action" disabled={!canSubmit}>
            {loading ? (
              <>
                <span className="spinner" /> Creating account…
              </>
            ) : (
              <>
                Create Account <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>

        <div className="auth-card-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </div>
      </div>
    </AuthShell>
  );
}
