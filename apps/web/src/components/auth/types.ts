import React , { type InputHTMLAttributes } from 'react';

export type AuthLayoutProps = {
  title: string;
  subtitle?: React.ReactNode;
  footer: { text: string; href: string; linkLabel: string };
  children: React.ReactNode; // the form
};

export type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  hint?: string; // grey help text under the input
  error?: string; // red message; shown instead of the hint
};
export type PhoneFieldProps = {
  id?: string; // default "phone"; must be unique on the page
  phone: string; // starting value only ("" or "+374 91 234567"); read at mount
  onPhoneChange: (phone: string) => void;
  hint?: string; // grey text under it (register: "Others can find you…")
  error?: string;
  autoFocus?: boolean;
};

export type ResendActivationProps = {
  email: string;
  justSent?: boolean; // an email went out a moment ago: start the cooldown
};
