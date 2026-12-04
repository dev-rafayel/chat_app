import { styles } from './styles';

// error section 
// renders nothing when there is no error
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <p role="alert" className={styles.error}>
      {message}
    </p>
  );
}
