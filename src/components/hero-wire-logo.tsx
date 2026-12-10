import Image from "next/image";

export default function HeroWireLogo() {
  return (
    <div
      role="img"
      aria-label="Nexlite Wires & Cables brand logo"
      className="hero-wire-logo__stage relative mx-auto w-full max-w-[520px] py-3 sm:py-5 lg:py-0"
    >
      <div className="relative aspect-[5/3] w-full">
        <Image
          src="/nexlite-logo.png"
          alt=""
          fill
          priority
          sizes="(max-width: 640px) 90vw, (max-width: 1024px) 70vw, 520px"
          className="hero-wire-logo__art object-contain"
        />
        <div
          aria-hidden="true"
          className="hero-wire-logo__sheen pointer-events-none absolute inset-0"
        />
      </div>
    </div>
  );
}
