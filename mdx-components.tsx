import { Pre } from 'fumadocs-ui/components/codeblock';
import { CodeBlock } from '@/components/mdx/code-block';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';

import { DocsTableComponents } from '@/components/docs/table';
import { Mermaid } from '@/components/mdx/mermaid';
import { MermaidGroup } from '@/components/mdx/mermaid-group';

export function getMDXComponents(components?: MDXComponents): MDXComponents {
  return {
    Tab,
    Tabs,
    Mermaid,
    MermaidGroup,
    ...defaultMdxComponents,
    ...DocsTableComponents,
    Table: DocsTableComponents.table,
    pre: ({ ref, ...props }) => {
      void ref;
      return (
        <CodeBlock {...props}>
          <Pre>{props.children}</Pre>
        </CodeBlock>
      );
    },
    code: ({ children, className, style, ...props }) => {
      const isInline = !className || !className.startsWith('language-');
      if (isInline) {
        return (
          <code
            className={`text-[var(--brand-accent)] bg-transparent border-0 p-0 ${className || ''}`}
            style={{
              color: 'var(--brand-accent)',
              backgroundColor: 'transparent',
              border: 'none',
              padding: '0',
              fontFamily: 'inherit',
              fontSize: 'inherit',
              fontWeight: 'inherit',
              fontStyle: 'inherit',
              ...style,
            }}
            {...props}
          >
            {children}
          </code>
        );
      }
      return <code className={className} {...props}>{children}</code>;
    },
    a: ({ href, children, style, ...props }) => {
      const Component = defaultMdxComponents.a || 'a';
      return (
        <Component
          href={href}
          style={{ color: 'currentColor', ...style }}
          {...props}
        >
          {children}
        </Component>
      );
    },
    ...components,
  };
}

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return getMDXComponents(components);
}
