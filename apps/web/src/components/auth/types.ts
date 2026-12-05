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