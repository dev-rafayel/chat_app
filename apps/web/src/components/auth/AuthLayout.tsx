import Link from 'next/link';
import type { ReactNode } from 'react';
import { styles } from './styles';
import { AuthLayoutProps } from './types';

export function AuthLayout({ title, footer, children }: AuthLayoutProps) {
  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <div className={styles.header}>
          <h1 className={styles.title}>{title}</h1>
        </div>

        {children}

        <p className={styles.footer}>
          {footer.text}{' '}
          <Link href={footer.href} className={styles.link}>
            {footer.linkLabel}
          </Link>
        </p>
      </div>
    </main>
  );
}
