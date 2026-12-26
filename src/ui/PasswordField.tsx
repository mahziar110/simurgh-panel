import { useState, type ComponentProps } from 'react';
import { Field } from './controls';
import { Icon } from './Icon';

export function PasswordField(props: Omit<ComponentProps<typeof Field>, 'type' | 'action'>) {
  const [shown, setShown] = useState(false);
  return (
    <Field
      autoComplete="new-password"
      {...props}
      type={shown ? 'text' : 'password'}
      action={
        <button type="button" className="text-button" aria-pressed={shown} onClick={() => setShown(!shown)}>
          <Icon name="eye" />
          {shown ? 'Hide' : 'Show'}
        </button>
      }
    />
  );
}
