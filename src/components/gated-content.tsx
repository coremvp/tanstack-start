'use client';

import './gated-content.css';
import { Paywall } from './paywall';

interface GatedContentProps {
  preview: string;
  title: string;
  description?: string;
}

export function GatedContent({ preview }: GatedContentProps) {
  return (
    <div className="relative">
      {/* Preview text - blurred */}
      <div className="gated-preview pb-96">
        <p className="text-muted-foreground leading-relaxed">{preview}</p>
        <p className="text-muted-foreground leading-relaxed blur-md select-none mt-4">
          Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt
          ut labore et dolore magna aliqua.
        </p>
        <p className="text-muted-foreground leading-relaxed blur-md select-none mt-4">
          Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea
          commodo consequat.
        </p>
      </div>

      {/* Gradient overlay */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-transparent via-background/60 to-background pointer-events-none"
        style={{ top: '3rem' }}
      />

      {/* Paywall - positioned over the blurred content */}
      <div className="absolute top-20 left-1/2 -translate-x-1/2 w-full max-w-md z-10">
        <Paywall />
      </div>
    </div>
  );
}
