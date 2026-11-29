"use client";

import { useHydrated } from '@tanstack/react-router';
import { CodeBlock as FumadocsCodeBlock } from 'fumadocs-ui/components/codeblock';
import type { ComponentProps } from 'react';

export function CodeBlock({
  allowCopy = true,
  ...props
}: ComponentProps<typeof FumadocsCodeBlock>) {
  const hydrated = useHydrated();
  return <FumadocsCodeBlock {...props} allowCopy={hydrated && allowCopy} />;
}
