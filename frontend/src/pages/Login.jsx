import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, ArrowRight, KeyRound, Lock, ShieldCheck, UserRound } from "lucide-react";
import { loginUser } from "../services/api.js";

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await loginUser(identifier, password);
      navigate("/app/assistant");
      window.location.reload();
    } catch (err) {
      setError(err.response?.data?.detail || "Invalid login credentials.");
    } finally {
      setLoading(false);
    }
  };

  const prefill = (userType) => {
    if (userType === "admin") {
      setIdentifier("admin");
      setPassword("admin123");
    } else {
      setIdentifier("user");
      setPassword("user123");
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-glow auth-glow-one" />
      <div className="auth-glow auth-glow-two" />

      <div className="card auth-card animate-fade-in">
        <div className="auth-card-header">
          <div className="auth-brand">
            <div className="auth-brand-mark">
              <Activity size={18} />
            </div>
            <span className="auth-brand-text">PUBLICHEALTH-AI</span>
          </div>

          <div className="auth-title-row">
            <Lock size={17} className="auth-title-icon" />
            <h2>Account Sign In</h2>
          </div>

          <p>PublicHealth-AI Multi-Agent RAG Platform</p>
        </div>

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
                placeholder="e.g. user or researcher@publichealth.ai"
              />
            </div>
          </div>

          <div className="auth-field-group">
            <label htmlFor="login-password">Password</label>
            <div className="auth-input-wrap">
              <KeyRound size={17} className="auth-field-icon" />
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg auth-action" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner" /> Authenticating…
              </>
            ) : (
              <>
                Sign In <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>

        <div className="auth-divider">
          <span>Quick Demo Login</span>
        </div>

        <div className="auth-demo-grid">
          <button className="btn btn-secondary btn-sm auth-demo-btn" onClick={() => prefill("user")} type="button">
            <UserRound size={14} /> Demo User
          </button>
          <button className="btn btn-secondary btn-sm auth-demo-btn" onClick={() => prefill("admin")} type="button">
            <ShieldCheck size={14} /> Admin User
          </button>
        </div>

        <div className="auth-card-footer">
          Don't have an account? <Link to="/register">Create account</Link>
        </div>
      </div>
    </div>
  );
}
