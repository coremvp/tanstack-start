import {
  rehypeCodeDefaultOptions,
  remarkMdxMermaid,
} from "fumadocs-core/mdx-plugins";
import {
  defineConfig,
  defineDocs,
  frontmatterSchema,
  metaSchema,
} from "fumadocs-mdx/config";
import { z } from "zod";

// Docs collection - uses defineDocs for docs + meta
export const docs = defineDocs({
  dir: "src/content/docs",
  docs: {
    schema: frontmatterSchema.extend({
      gated: z.boolean().optional(),
    }),
    postprocess: {
      includeProcessedMarkdown: true,
    },
  },
  meta: {
    schema: metaSchema.extend({
      gated: z.boolean().optional(),
    }),
  },
});

const blogDateSchema = z.coerce
  .date()
  .transform((value) => value.toISOString());

const blogFrontmatterSchema = frontmatterSchema
  .extend({
    title: z.string().min(1),
    description: z.string().min(1),
    date: blogDateSchema,
    updated: blogDateSchema.optional(),
    author: z.string().min(1).optional(),
    tags: z.array(z.string().min(1)).optional(),
    featured: z.boolean().optional(),
    index: z.boolean(),
  })
  .superRefine((value, context) => {
    if (value.updated && value.updated <= value.date) {
      context.addIssue({
        code: "custom",
        message: "updated must be later than date",
        path: ["updated"],
      });
    }
  });

export const blog = defineDocs({
  dir: "src/content/blogs",
  docs: {
    schema: blogFrontmatterSchema,
    postprocess: {
      includeProcessedMarkdown: true,
    },
  },
  meta: {
    schema: metaSchema.extend({
      description: z.string().optional(),
    }),
  },
});

export const changelog = defineDocs({
  dir: "src/content/changelog",
  docs: {
    schema: frontmatterSchema
      .extend({
        title: z.string().min(1),
        description: z.string().min(1),
        date: blogDateSchema,
        updated: blogDateSchema.optional(),
        pullRequest: z.url().optional(),
        relatedPullRequests: z.array(z.url()).optional(),
        relatedIssues: z.array(z.url()).optional(),
        openFollowUpIssues: z.array(z.url()).optional(),
      })
      .superRefine((value, context) => {
        if (value.updated && value.updated <= value.date) {
          context.addIssue({
            code: "custom",
            message: "updated must be later than date",
            path: ["updated"],
          });
        }
      }),
    postprocess: {
      includeProcessedMarkdown: true,
    },
  },
});

export default defineConfig({
  mdxOptions: {
    remarkPlugins: [remarkMdxMermaid],
    rehypeCodeOptions: {
      themes: {
        light: "github-light",
        dark: "github-dark",
      },
      transformers: [...(rehypeCodeDefaultOptions.transformers ?? [])],
    },
  },
});
