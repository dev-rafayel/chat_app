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
  country: string; // ISO code, e.g. "AM"
  onCountryChange: (country: string) => void;
  phone: string; // as typed
  onPhoneChange: (phone: string) => void;
  hint?: string; // grey text under it (register: "Others can find you…")
  error?: string;
  autoFocus?: boolean;
};

export type ResendActivationProps = {
  email: string;
  justSent?: boolean; // an email went out a moment ago: start the cooldown
};
