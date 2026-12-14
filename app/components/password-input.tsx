"use client";

import { useState } from "react";

export default function PasswordInput({
  name,
  placeholder,
  autoComplete,
  required = false,
  minLength,
}: {
  name: string;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="password-field">
      <input
        name={name}
        type={visible ? "text" : "password"}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required={required}
        minLength={minLength}
      />
      <button
        type="button"
        className="password-toggle"
        aria-label={visible ? "Hide password" : "Show password"}
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M2.2 12s3.5-6 9.8-6 9.8 6 9.8 6-3.5 6-9.8 6-9.8-6-9.8-6Z" />
            <circle cx="12" cy="12" r="2.6" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m3 3 18 18M10.6 6.2A10.7 10.7 0 0 1 12 6c6.3 0 9.8 6 9.8 6a17 17 0 0 1-3.1 3.8M6.7 6.8C3.7 8.5 2.2 12 2.2 12s3.5 6 9.8 6c1.4 0 2.6-.3 3.7-.8" />
          </svg>
        )}
      </button>
    </span>
  );
}
