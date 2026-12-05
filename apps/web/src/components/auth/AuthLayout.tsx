import Link from 'next/link';
import { styles } from './styles';
import { AuthLayoutProps } from './types';

export function AuthLayout({ title, subtitle, footer, children }: AuthLayoutProps) {
  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <div className={styles.header}>
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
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
