import { useState } from 'react';

// Generic username/password form shell. Not currently rendered by the app
// (Landing implements its own inline register/login panels), kept available
// for reuse.
export function AuthForm({ title, buttonText, onSubmit, toggleText, onToggle, fields }) {
  const [form, setForm] = useState({ username: '', password: '' });

  const handleChange = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));
  const submit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <div className="auth-shell glass-card">
      <h2>{title}</h2>
      <p>Access your reef dashboard and manage your devices from one secure account.</p>
      <form onSubmit={submit} className="auth-form">
        <label>
          Username
          <input value={form.username} onChange={handleChange('username')} required />
        </label>
        <label>
          Password
          <input type="password" value={form.password} onChange={handleChange('password')} required />
        </label>
        <button type="submit" className="btn btn-primary">{buttonText}</button>
        <button type="button" className="btn btn-ghost" onClick={onToggle}>{toggleText}</button>
      </form>
    </div>
  );
}
