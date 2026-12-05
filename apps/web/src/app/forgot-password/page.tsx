'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { styles } from '@/components/auth/styles';
import { EmailStep } from './EmailStep';
import { CodeStep } from './CodeStep';
import { PasswordStep } from './PasswordStep';
import type { Step } from './types';

// One page, three screens. The page only remembers which step we're on and
// the data that later steps need (email, code); each step handles its own form.
export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resendAfter, setResendAfter] = useState(0);

  function startOver() {
    setCode('');
    setStep('email');
  }

  const header = {
    email: {
      title: 'Reset your password',
      subtitle: "Enter your account's email and we'll send you a code.",
    },
    code: {
      title: 'Check your email',
      subtitle: (
        <>
          If an account exists for <strong>{email}</strong>, a verification code has been sent
        </>
      ),
    },
    password: { title: 'Choose a new password', subtitle: undefined },
    done: { title: 'Password updated', subtitle: undefined },
  }[step];

  return (
    <AuthLayout
      title={header.title}
      subtitle={header.subtitle}
      footer={{ text: 'Remembered it?', href: '/login', linkLabel: 'Sign in' }}
    >
      {step === 'email' && (
        <EmailStep
          onSent={(sentTo, waitSeconds) => {
            setEmail(sentTo);
            setResendAfter(waitSeconds);
            setStep('code');
          }}
        />
      )}

      {step === 'code' && (
        <CodeStep
          email={email}
          resendAfterSeconds={resendAfter}
          onVerified={(verified) => {
            setCode(verified);
            setStep('password');
          }}
          onChangeEmail={startOver}
        />
      )}

      {step === 'password' && (
        <PasswordStep
          email={email}
          code={code}
          onDone={() => setStep('done')}
          onStartOver={startOver}
        />
      )}

      {step === 'done' && (
        <div className={styles.form}>
          <p role="status" className={styles.success}>
            Your password has been changed
          </p>
          <Link href="/login" className={`${styles.button} flex items-center justify-center`}>
            Sign in
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
