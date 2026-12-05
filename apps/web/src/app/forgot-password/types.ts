// which screen of the reset flow is shown
export type Step = 'email' | 'code' | 'password' | 'done';

export type EmailStepProps = {
  onSent: (email: string, resendAfterSeconds: number) => void;
};

export type CodeStepProps = {
  email: string;
  resendAfterSeconds: number; // countdown to start with (from the first send)
  onVerified: (code: string) => void;
  onChangeEmail: () => void;
};

export type PasswordStepProps = {
  email: string;
  code: string;
  onDone: () => void;
  onStartOver: () => void;
};
