import { QueryClient, type QueryFunctionContext } from '@tanstack/react-query';

/**
 * Answers every query from its own cache and drops every mutation, so the real
 * timeline components can run on sample data without reaching the server.
 */
export class LocalQueryClient extends QueryClient {
  constructor() {
    super({ defaultOptions: { queries: { gcTime: Infinity } } });
  }

  // `never` fits the generic signatures of the methods being replaced.
  override defaultQueryOptions(options: never): never {
    return {
      ...(super.defaultQueryOptions(options) as object),
      queryFn: ({ queryKey }: QueryFunctionContext) =>
        this.getQueryData(queryKey) ?? null,
      staleTime: Infinity,
      networkMode: 'always',
    } as never;
  }

  override defaultMutationOptions(options: never): never {
    return {
      ...(super.defaultMutationOptions(options) as object),
      mutationFn: async () => null,
      networkMode: 'always',
    } as never;
  }
}
