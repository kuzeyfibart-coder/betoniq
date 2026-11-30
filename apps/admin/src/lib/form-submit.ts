import { startTransition, type FormEvent } from 'react';

/**
 * Submits a form to a server action WITHOUT React's automatic form reset, so
 * the user's input survives a validation error (long tables such as sieve
 * limits would otherwise be wiped). The clicked submit button's name/value is
 * kept. Use the `isPending` value of useActionState for the button state.
 */
export function keepValuesOnSubmit(action: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => action(formData));
  };
}
