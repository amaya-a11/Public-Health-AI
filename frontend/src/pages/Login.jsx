import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, UserRound } from "lucide-react";
import { loginUser, errorMessage, homePathFor } from "../services/api.js";
import PasswordInput from "../components/PasswordInput.jsx";
import AuthShell from "../components/AuthShell.jsx";

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const params = new URLSearchParams(window.location.search);
  const sessionExpired = params.get("expired") === "1";
  const accountDeleted = params.get("deleted") === "1";
  const [error, setError] = useState(sessionExpired ? "Your session has ended. Please log in again." : "");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await loginUser(identifier, password);
      navigate(homePathFor(data?.user));
      window.location.reload();
    } catch (err) {
      setError(errorMessage(err, "Invalid login credentials."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <div className="auth-form-card animate-fade-in">
        <div className="auth-form-head">
          <h1>Welcome back</h1>
          <p>Sign in to ask questions and see your history.</p>
        </div>

        {accountDeleted && !error && (
          <div className="profile-notice ok" style={{ marginBottom: "1rem" }}>
            Your account and all of your questions have been deleted.
          </div>
        )}
        {error && <div className="auth-error-banner">{error}</div>}

        <form onSubmit={handleLogin} className="auth-form">
          <div className="auth-field-group">
            <label htmlFor="login-identifier">Username or Email</label>
            <div className="auth-input-wrap">
              <UserRound size={17} className="auth-field-icon" />
              <input
                id="login-identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Your username or email"
                autoComplete="username"
              />
            </div>
          </div>

          <div className="auth-field-group">
            <label htmlFor="login-password">Password</label>
            <PasswordInput
              id="login-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          <button type="submit" className="btn btn-primary btn-lg auth-action" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner" /> Signing in…
              </>
            ) : (
              <>
                Sign In <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>

        <div className="auth-card-footer">
          New to PublicHealth-AI? <Link to="/register">Create a free account</Link>
        </div>
      </div>
    </AuthShell>
  );
}
