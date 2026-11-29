import { cn } from "@/lib/utils";
import { BlurFade } from "@/components/ui/blur-fade";

export function SectionHeading({
  id,
  title,
  subtitle,
  className,
}: {
  id?: string;
  title: string;
  subtitle: string;
  className?: string;
}) {
  return (
    <BlurFade inView>
      <h2
        id={id}
        className={cn(
          "text-balance text-3xl leading-[1.12] font-medium tracking-[-0.04em] sm:text-4xl lg:text-[42px]",
          className,
        )}
      >
        <span className="block text-gray-950">{title}</span>
        <span className="block text-gray-500">{subtitle}</span>
      </h2>
    </BlurFade>
  );
}
