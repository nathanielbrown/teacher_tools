import React from 'react';

export const lazyTool = <
  TModule extends Record<string, unknown>,
  TKey extends keyof TModule,
>(
  loader: () => Promise<TModule>,
  exportName: TKey
): React.LazyExoticComponent<React.ComponentType> =>
  React.lazy(() =>
    loader().then((mod) => ({
      default: mod[exportName] as React.ComponentType,
    }))
  );
