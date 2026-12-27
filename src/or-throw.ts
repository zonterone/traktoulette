import type { ResultAsync } from "neverthrow";

export const orThrow = async <T>(request: ResultAsync<T, string>) => {
  const result = await request;
  if (result.isErr()) throw new Error(result.error);
  return result.value;
};
