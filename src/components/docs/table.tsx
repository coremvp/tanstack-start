import type { ComponentPropsWithoutRef } from 'react';

const DocsTable = ({ className, style, ...props }: ComponentPropsWithoutRef<'table'>) => (
  <div className="not-prose overflow-x-auto my-6">
    <table
      className={`w-full border-collapse text-left text-sm [&_tbody_tr:last-child_td]:border-b-0 ${className || ''}`}
      style={{ background: 'transparent', ...style }}
      {...props}
    />
  </div>
);

const DocsTd = ({ className, style, ...props }: ComponentPropsWithoutRef<'td'>) => (
  <td
    className={`px-3 py-4 align-top border-b border-[var(--color-fd-border)] first:pl-0 [&_code]:text-[var(--brand-accent)] [&_code]:bg-transparent [&_code]:border-0 [&_code]:p-0 [&_code]:font-mono [&_code]:text-[0.95em] [&_code]:font-medium ${className || ''}`}
    style={{ background: 'transparent', ...style }}
    {...props}
  />
);

const DocsTh = ({ className, style, ...props }: ComponentPropsWithoutRef<'th'>) => (
  <th
    className={`px-3 py-2.5 align-bottom border-b border-[var(--color-fd-border)] text-left font-bold first:pl-0 [&_code]:text-[var(--brand-accent)] [&_code]:bg-transparent [&_code]:border-0 [&_code]:p-0 [&_code]:font-mono [&_code]:text-[0.95em] [&_code]:font-bold ${className || ''}`}
    style={{ background: 'transparent', ...style }}
    {...props}
  />
);

export const DocsTableComponents = {
  table: DocsTable,
  td: DocsTd,
  th: DocsTh,
};

export { DocsTable, DocsTd, DocsTh };

