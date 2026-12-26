import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { Icon, type IconName } from './Icon';

type Kind = 'default' | 'primary' | 'danger' | 'danger-solid' | 'link';

interface Look {
  kind?: Kind;
  icon?: IconName;
}

export function Button({
  kind = 'default', icon, busy, disabled, children, className = '', ...rest
}: Look & { busy?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`button button-${kind} ${className}`}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function ButtonLink({ kind = 'default', icon, children, ...rest }: Look & LinkProps) {
  return (
    <Link className={`button button-${kind}`} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </Link>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  /** Sits at the end of the label line, for example a "Show" button. */
  action?: ReactNode;
}

export function Field({ label, hint, error, optional, action, className = '', ...input }: FieldProps) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={`field ${className}`}>
      <div className="field-label">
        <label htmlFor={id}>
          {label}
          {optional && <span className="muted"> (optional)</span>}
        </label>
        {action}
      </div>
      <input
        id={id}
        type="text"
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        {...input}
      />
      {note && (
        <span id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>
          {note}
        </span>
      )}
    </div>
  );
}

export function Checkbox({ label, detail, ...input }: InputHTMLAttributes<HTMLInputElement> & {
  label: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <label className="check">
      <input type="checkbox" {...input} />
      <span>
        <span className="strong">{label}</span>
        {detail && <span className="check-detail">{detail}</span>}
      </span>
    </label>
  );
}
