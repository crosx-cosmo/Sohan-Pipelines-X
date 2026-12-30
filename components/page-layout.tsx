import * as React from 'react';

/**
 * PageLayout provides consistent top padding and minimum viewport height
 * for subpages beneath the persistent fixed header.
 */
export function PageLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="pt-16 lg:pt-25 min-h-[calc(100dvh-15.625rem)] flex-1 flex flex-col w-full min-w-0 max-w-full overflow-x-clip">
      {children}
    </main>
  );
}

