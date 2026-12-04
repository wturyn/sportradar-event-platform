export type NonEmptyArray<T> = readonly [T, ...T[]];

export const append = <T extends object>(items: readonly T[], item: T): NonEmptyArray<T> => {
  const [first, ...rest] = items;
  return first === undefined ? [item] : [first, ...rest, item];
};

export const lastOf = <T>(items: NonEmptyArray<T>): T => items.at(-1) ?? items[0];
