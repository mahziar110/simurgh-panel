/** The same limits as the request classes in simurgh-core. Each returns a message, or undefined when fine. */
type Check = (value: string) => string | undefined;

export const checkUsername: Check = (value) => {
  const length = value.trim().length;
  if (length < 3 || length > 100) return 'Use 3 to 100 characters.';
  if (/[\s/\\]/.test(value.trim())) return 'Leave out spaces and slashes.';
  return undefined;
};

export const checkEmail: Check = (value) => {
  if (!/^[^\s@]+@[^\s@]+$/.test(value.trim())) return 'Enter an email address, such as name@example.com.';
  if (value.trim().length > 254) return 'Use at most 254 characters.';
  return undefined;
};

export const checkPersonName: Check = (value) =>
  value.trim().length > 100 ? 'Use at most 100 characters.' : undefined;

export const checkPassword: Check = (value) => {
  if (!value.trim()) return 'Enter a password.';
  if (value.length < 6) return 'Use at least 6 characters.';
  // The server counts bytes, and letters outside the Latin alphabet take more than one.
  if (new TextEncoder().encode(value).length > 72) return 'This password is too long. Use fewer characters.';
  return undefined;
};

export const checkNamed = ({ name, code, description }: { name: string; code: string; description: string }) =>
  found({
    name: !name.trim() ? 'Enter a name.' : name.trim().length > 100 ? 'Use at most 100 characters.' : undefined,
    code: !code.trim() ? 'Enter a code.' : code.trim().length > 100 ? 'Use at most 100 characters.' : undefined,
    description: description.length > 500 ? 'Use at most 500 characters.' : undefined,
  });

/** Keeps only the fields that have a message. */
export function found(checks: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(Object.entries(checks).filter((entry): entry is [string, string] => Boolean(entry[1])));
}

/** Moves focus to the first field with an error, once React has marked it. */
export function focusFirstError(form: HTMLElement) {
  requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid]')?.focus());
}
