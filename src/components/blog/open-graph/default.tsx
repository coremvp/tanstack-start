import { Logo } from "@/components/logo";

export type BlogArtworkCompositionProps = {
  title: string;
  format: "card" | "social";
  background?: string;
};

function CoverPattern({ id }: { id: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 630"
      preserveAspectRatio="none"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    >
      <defs>
        <pattern
          id={`${id}-dots`}
          width="22"
          height="22"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="11" cy="11" r="1.65" fill="white" opacity="0.48" />
        </pattern>
        <radialGradient
          id={`${id}-upper`}
          gradientUnits="userSpaceOnUse"
          cx="820"
          cy="55"
          r="440"
        >
          <stop offset="0" stopColor="white" stopOpacity="0.58" />
          <stop offset="0.48" stopColor="white" stopOpacity="0.24" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <radialGradient
          id={`${id}-lower`}
          gradientUnits="userSpaceOnUse"
          cx="380"
          cy="580"
          r="400"
        >
          <stop offset="0" stopColor="white" stopOpacity="0.58" />
          <stop offset="0.48" stopColor="white" stopOpacity="0.24" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id={`${id}-mask`}>
          <rect width="1200" height="630" fill={`url(#${id}-upper)`} />
          <rect width="1200" height="630" fill={`url(#${id}-lower)`} />
        </mask>
      </defs>
      <rect
        width="1200"
        height="630"
        fill={`url(#${id}-dots)`}
        mask={`url(#${id}-mask)`}
      />
    </svg>
  );
}

export function DefaultBlogArtworkComposition({
  title,
  format,
  background = "/blog/backgrounds/graphite-glow.jpg",
}: BlogArtworkCompositionProps) {
  const patternId = `blog-cover-${title.toLowerCase().replace(/[^a-z0-9]/g, "-")}`;
  if (format === "card") {
    return (
      <div
        aria-hidden="true"
        className="relative flex h-full w-full flex-col items-center justify-center bg-[#171717] text-center text-white [container-type:inline-size]"
        style={{
          backgroundImage: `url(${background})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="absolute inset-0 bg-black/20" />
        <CoverPattern id={patternId} />
        <span className="relative flex items-center gap-[1cqw]">
          <Logo className="size-[4.5cqw]" />
          <span className="text-[2.333cqw] font-semibold">CoreMVP</span>
        </span>
        <span className="relative mt-[2cqw] max-w-[44%] text-[5cqw] leading-[1.12] font-semibold tracking-[-0.04em]">
          {title}
        </span>
      </div>
    );
  }

  return (
    <div
      style={{
        alignItems: "center",
        backgroundColor: "#171717",
        backgroundImage: `url(${background})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        color: "white",
        display: "flex",
        flexDirection: "column",
        height: "100%",
        justifyContent: "center",
        position: "relative",
        width: "100%",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          background: "rgba(0,0,0,0.2)",
        }}
      />
      <CoverPattern id={patternId} />
      <div
        style={{
          alignItems: "center",
          display: "flex",
          gap: 12,
          justifyContent: "center",
          position: "relative",
        }}
      >
        <Logo style={{ color: "white", height: 54, width: 54 }} />
        <div
          style={{
            display: "flex",
            fontFamily: "Geist",
            fontSize: 28,
            fontWeight: 600,
          }}
        >
          CoreMVP
        </div>
      </div>

      <div
        style={{
          display: "flex",
          fontFamily: "Geist",
          fontSize: 60,
          fontWeight: 600,
          justifyContent: "center",
          lineHeight: 1.12,
          letterSpacing: -2.4,
          marginTop: 24,
          position: "relative",
          textAlign: "center",
          width: 528,
        }}
      >
        {title}
      </div>
    </div>
  );
}
