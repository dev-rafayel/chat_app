// which screen of the reset flow is shown
export type Step = 'email' | 'code' | 'password' | 'done';

export type EmailStepProps = {
  onSent: (email: string) => void;
};

export type CodeStepProps = {
  email: string;
  onVerified: (code: string) => void;
  onChangeEmail: () => void;
};

export type PasswordStepProps = {
  email: string;
  code: string;
  onDone: () => void;
  onStartOver: () => void;
};
