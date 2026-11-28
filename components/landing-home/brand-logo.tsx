import Image from "next/image";

export function HomeBrandLogo({
  size = "md",
  priority = false,
}: {
  size?: "sm" | "md";
  priority?: boolean;
}) {
  const iconSize = size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const textSize = size === "sm" ? "text-[18px]" : "text-[19px]";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[10px] border ${iconSize}`}
        style={{
          backgroundColor: "var(--lp-brand-badge-bg)",
          borderColor: "var(--lp-brand-badge-border)",
        }}
      >
        <Image
          src="/brand/husky-mark-blue.webp"
          alt=""
          width={72}
          height={72}
          unoptimized
          priority={priority}
          aria-hidden="true"
          className="h-full w-full object-contain p-0.5"
        />
      </span>
      <span
        className={`lp-brand-wordmark ${textSize} leading-none tracking-[-0.03em]`}
      >
        <span className="lp-brand-primary font-semibold">Repairs </span>
        <span className="lp-brand-accent font-extrabold">helper</span>
      </span>
    </span>
  );
}
