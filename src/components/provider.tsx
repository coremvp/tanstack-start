'use client';

import { RootProvider } from 'fumadocs-ui/provider/tanstack';
import type { ReactNode } from 'react';
import { TooltipProvider } from '@radix-ui/react-tooltip';

import CustomSearchDialog from '@/components/custom-search';

interface ProviderProps {
  children: ReactNode;
}

export function Provider({ children }: ProviderProps) {
  return (
    <RootProvider
      search={{
        SearchDialog: CustomSearchDialog,
      }}
      theme={{
        enabled: false,
        defaultTheme: 'dark',
        forcedTheme: 'dark',
      }}
    >
      <TooltipProvider>{children}</TooltipProvider>
    </RootProvider>
  );
}
