export type Ok<T> = { readonly ok: true; readonly value: T };

export type Err<E> = { readonly ok: false; readonly error: E };

export type Result<T, E> = Ok<T> | Err<E>;

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value });

export const err = <E>(error: E): Err<E> => ({ ok: false, error });

export const orThrow = <T>(result: Result<T, unknown>): T => {
  if (!result.ok) {
    throw new Error(`Invariant violated: ${JSON.stringify(result.error)}`);
  }
  return result.value;
};
