// Tailwind class lists shared by the auth pages (login, register).
export const styles = {
  page: 'bg-white flex min-h-screen items-center justify-center px-4 py-12',
  container: 'flex w-full max-w-sm flex-col gap-8',
  header: 'text-center',
  title: 'text-black text-2xl font-semibold tracking-tight',
  form: 'flex flex-col gap-5 rounded-xl border border-zinc-200 bg-white p-7',
  error:
    'rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-700',
  field: 'flex flex-col gap-1.5',
  label: 'text-sm font-medium text-zinc-700',
  input:
    'h-11 rounded-lg border border-zinc-300 px-3 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100',
  button:
    'h-11 rounded-lg bg-indigo-600 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60',
  footer: 'text-center text-sm text-zinc-600',
  link: 'font-medium text-indigo-700 hover:text-indigo-900',
  hint: 'text-xs text-zinc-500',
  // country picker next to the phone input
  select:
    'h-11 w-36 shrink-0 rounded-lg border border-zinc-300 bg-white px-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100',
  fieldError: 'text-xs font-medium text-red-700',
  subtitle: 'mt-2 text-sm text-zinc-600',
  success:
    'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800',
  // small link-looking button ("Resend code", "Use a different email")
  textButton:
    'text-sm font-medium text-indigo-700 hover:text-indigo-900 disabled:text-zinc-400',
  // row under the form's main button
  actions: 'flex items-center justify-between',
  // "Forgot password?" under the password input
  forgotLink: 'self-end text-sm font-medium text-indigo-700 hover:text-indigo-900',
};
