import type { Metadata } from 'next';
import Link from 'next/link';
import { ForgotForm } from '@/shots/login-form';

export const metadata: Metadata = { title: 'Reset password' };

export default function Forgot() {
  return (
    <div className="auth-card">
      <h1>Reset your password</h1>
      <p className="muted">We’ll email you a link to set a new password for your Northem account.</p>
      <ForgotForm />
      <p className="dim small"><Link href="/login">Back to sign in</Link></p>
    </div>
  );
}
