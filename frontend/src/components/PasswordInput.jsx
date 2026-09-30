import React, { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";

// Password field with a show/hide toggle and a Caps Lock warning (used on Login, Register and Profile)
export default function PasswordInput({ id, value, onChange, placeholder = "••••••••", autoComplete, required = true, invalid = false }) {
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const checkCaps = (e) => setCapsLock(Boolean(e.getModifierState && e.getModifierState("CapsLock")));

  return (
    <>
      <div className="auth-input-wrap">
        <KeyRound size={17} className="auth-field-icon" />
        <input
          id={id}
          type={visible ? "text" : "password"}
          required={required}
          value={value}
          onChange={onChange}
          onKeyUp={checkCaps}
          onKeyDown={checkCaps}
          onBlur={() => setCapsLock(false)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={invalid || undefined}
          className={`auth-input-with-toggle${invalid ? " auth-input-invalid" : ""}`}
        />
        <button
          type="button"
          className="auth-password-toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          title={visible ? "Hide password" : "Show password"}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {capsLock && <div className="auth-hint auth-hint-warn">Caps Lock is on</div>}
    </>
  );
}

// Same rules as the server (auth.py): 8-128 characters with at least one letter and one number
export function passwordChecks(pw) {
  return [
    { label: "At least 8 characters", ok: pw.length >= 8 && pw.length <= 128 },
    { label: "Contains a letter", ok: /[A-Za-z]/.test(pw) },
    { label: "Contains a number", ok: /\d/.test(pw) },
  ];
}

export function passwordStrength(pw) {
  if (!pw) return { score: 0, label: "", color: "transparent" };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (!passwordChecks(pw).every((c) => c.ok)) score = Math.min(score, 1);
  const levels = [
    { label: "Too weak", color: "#ef4444" },
    { label: "Weak", color: "#f97316" },
    { label: "Fair", color: "#f59e0b" },
    { label: "Good", color: "#22c55e" },
    { label: "Strong", color: "#10b981" },
  ];
  const idx = Math.max(0, Math.min(4, score - 1));
  return { score: idx + 1, ...levels[idx] };
}
