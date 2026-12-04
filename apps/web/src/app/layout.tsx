import { AuthProvider } from '@/context/AuthProvider';
import { inter } from './constants';
import './globals.css';

// Next only reads metadata that the layout itself exports
export { metadata } from './constants';

// The root layout wraps EVERY page. Next requires this file.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-stone-50 text-zinc-900 antialiased`}>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
