import { styles } from './styles';
import { FieldProps } from './types';

export function Field({ id, label, hint, error, ...inputProps }: FieldProps) {
  const message = error ?? hint;

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <input
        id={id}
        aria-describedby={message ? `${id}-msg` : undefined}
        aria-invalid={error ? true : undefined}
        className={styles.input}
        {...inputProps}
      />
      {message && (
        <p id={`${id}-msg`} className={error ? styles.fieldError : styles.hint}>
          {message}
        </p>
      )}
    </div>
  );
}
