type ScoobyLogoProps = {
  /** Mark size in pixels. */
  size?: number;
  /** Show the "Scooby" wordmark next to the mark. */
  showWordmark?: boolean;
  className?: string;
};

/**
 * Scooby brand mark.
 *
 * `/logos/scooby-mark.svg` is a vector cut-out of the supplied artwork, used as a
 * CSS mask so the mark is painted with the theme accent. That keeps the logo
 * crisp at any size and in step with light/dark surfaces, without a white plate
 * behind it.
 *
 * The mark is decorative: every placement sits next to the visible "Scooby"
 * wordmark or a heading, so an accessible name here would only duplicate them.
 */
export function ScoobyLogo({ size = 24, showWordmark = false, className }: ScoobyLogoProps) {
  return (
    <span className={["inline-flex min-w-0 items-center gap-2", className].filter(Boolean).join(" ")}>
      <span
        aria-hidden="true"
        className="block shrink-0 bg-[var(--accent)]"
        style={{
          width: size,
          height: size,
          WebkitMaskImage: "url(/logos/scooby-mark.svg)",
          WebkitMaskRepeat: "no-repeat",
          WebkitMaskPosition: "center",
          WebkitMaskSize: "contain",
          maskImage: "url(/logos/scooby-mark.svg)",
          maskRepeat: "no-repeat",
          maskPosition: "center",
          maskSize: "contain",
        }}
      />
      {showWordmark ? (
        <span className="truncate text-sm font-semibold tracking-tight text-[var(--foreground)]">
          Scooby
        </span>
      ) : null}
    </span>
  );
}
