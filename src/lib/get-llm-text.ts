type SourcePage = {
  data: {
    title: string;
    getText: (format: "processed") => Promise<string>;
  };
  url: string;
};

export async function getLLMText(page: SourcePage) {
  const markdown = await page.data.getText("processed");

  return `# ${page.data.title} (${page.url})\n\n${markdown}`;
}

export function markdownResponse(markdown: string, gated = false) {
  return new Response(markdown, {
    headers: {
      "Cache-Control": gated
        ? "private, no-store"
        : "public, max-age=0, must-revalidate",
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: gated ? "Accept, Cookie" : "Accept",
    },
  });
}

export function markdownAccessDeniedResponse() {
  return new Response("Access to this page requires authorization.", {
    status: 403,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept, Cookie",
    },
  });
}

export function markdownNotFoundResponse() {
  return new Response(
    `# CoreMVP TanStack Start page not found

This machine-readable page does not exist.

- [Template discovery](/llms.txt)
- [Documentation](/docs)
- [Blog](/blog)
- [TanStack Start template source](https://github.com/coremvp/tanstack-start)
`,
    {
      status: 404,
      headers: {
        "Cache-Control": "public, max-age=0, must-revalidate",
        "Content-Type": "text/markdown; charset=utf-8",
        Vary: "Accept",
      },
    },
  );
}

export function markdownHeadResponse(response: Response) {
  return new Response(null, {
    status: response.status,
    headers: response.headers,
  });
}
