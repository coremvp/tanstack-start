import { Mermaid } from "./mermaid";

export type MermaidGroupItem = {
  title: string;
  chart: string;
};

const gridColumns = {
  1: "lg:grid-cols-1",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
} as const;

export function MermaidGroup({
  items,
  columns,
}: {
  items: MermaidGroupItem[];
  columns?: keyof typeof gridColumns;
}) {
  const columnClass =
    gridColumns[
      columns ?? (Math.min(items.length, 3) as keyof typeof gridColumns)
    ];

  return (
    <div className={`grid w-full grid-cols-1 gap-4 ${columnClass}`}>
      {items.map((item) => (
        <div key={item.title} className="min-w-0">
          <div className="mb-2 text-center text-sm font-medium text-fd-foreground">
            {item.title}
          </div>
          <Mermaid chart={item.chart} />
        </div>
      ))}
    </div>
  );
}
