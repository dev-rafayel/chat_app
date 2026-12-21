// Tailwind class lists shared by the auth pages (login, register).
export const styles = {
  page: 'bg-canvas flex min-h-dvh items-center justify-center px-4 py-12',
  container: 'flex w-full max-w-sm flex-col gap-8',
  header: 'text-center',
  title: 'text-fg text-2xl font-semibold tracking-tight',
  form: 'flex flex-col gap-5 rounded-3xl bg-surface p-7 shadow-sm ring-1 ring-line',
  error:
    'rounded-xl bg-danger-soft px-3 py-2.5 text-sm font-medium text-danger',
  field: 'flex flex-col gap-1.5',
  label: 'text-sm font-medium text-secondary',
  input:
    'h-11 rounded-xl bg-subtle px-3 text-[15px] text-fg ring-1 ring-line-strong outline-none placeholder:text-muted focus:ring-faint',
  button:
    'h-11 cursor-pointer rounded-xl bg-accent text-[15px] font-semibold text-white hover:bg-accent-hover disabled:opacity-60',
  footer: 'text-center text-sm text-secondary',
  link: 'font-medium text-accent hover:text-accent-hover',
  hint: 'text-xs text-muted',
  // country picker next to the phone input
  select:
    'h-11 w-36 shrink-0 rounded-xl bg-subtle px-2 text-[15px] ring-1 ring-line-strong outline-none focus:ring-faint',
  fieldError: 'text-xs font-medium text-danger',
  subtitle: 'mt-2 text-sm text-secondary',
  success:
    'rounded-xl bg-success-soft px-3 py-2.5 text-sm font-medium text-success',
  // small link-looking button ("Resend code", "Use a different email")
  textButton:
    'text-sm font-medium text-accent hover:text-accent-hover disabled:text-faint',
  // row under the form's main button
  actions: 'flex items-center justify-between',
  // "Forgot password?" under the password input
  forgotLink: 'self-end text-sm font-medium text-accent hover:text-accent-hover',
};
