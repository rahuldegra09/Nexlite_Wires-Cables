"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";

export default function Header() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuCloseRef = useRef<HTMLButtonElement>(null);
  const menuPanelRef = useRef<HTMLElement>(null);

  const links = [
    { name: "Home", href: "/" },
    { name: "Products", href: "/products" },
    { name: "About Us", href: "/about" },
    { name: "Contact", href: "/contact" },
  ];

  function isActive(href: string) {
    return href === "/"
      ? pathname === "/"
      : pathname === href || pathname.startsWith(`${href}/`);
  }

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    menuTriggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    menuCloseRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = Array.from(
        menuPanelRef.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled])',
        ) ?? [],
      ).filter((element) => element.offsetWidth > 0 || element.offsetHeight > 0);
      const first = focusable[0];
      const last = focusable.at(-1);

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeMenu, menuOpen]);

  return (
    <header className="sticky top-0 z-50 h-[82px] border-b border-white/10 bg-deep-teal/90 shadow-[0_12px_30px_rgba(16,24,32,0.24)] backdrop-blur-2xl max-[820px]:h-[70px]">
      <div className="mx-auto flex h-full w-[calc(100%-40px)] max-w-7xl items-center justify-between gap-5 max-[820px]:w-[calc(100%-30px)]">
        {/* Logo */}
        <Link
          href="/"
          className="flex items-center text-white"
          onClick={closeMenu}
        >
          <Image
            src="/nexlite-logo.png"
            alt="Nexlite Wires & Cables"
            width={1513}
            height={911}
            priority
            sizes="(max-width: 820px) 105px, 130px"
            className="h-[56px] w-auto object-contain transition-transform duration-300 hover:scale-[1.03] sm:h-[62px] md:h-[66px]"
          />
        </Link>

        {/* Desktop Navigation */}
        <nav
          className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.045] p-1.5 shadow-inner backdrop-blur-xl max-[820px]:hidden"
          aria-label="Main navigation"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={`rounded-full px-4 py-2.5 text-[13px] font-semibold transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper-light ${
                isActive(link.href)
                  ? "bg-white/10 text-copper-light shadow-sm"
                  : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              {link.name}
            </Link>
          ))}
        </nav>

        {/* Desktop Contact Button */}
        <div className="flex items-center gap-3 max-[820px]:hidden">
          <Link
            href="/contact"
            className="group inline-flex min-h-11.75 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-copper to-indigo-700 px-5 text-[13px] font-bold text-white shadow-lg shadow-copper/25 transition duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-copper/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper-light focus-visible:ring-offset-2 focus-visible:ring-offset-deep-teal max-[650px]:hidden"
          >
            Get in touch
            <ArrowUpRight
              size={15}
              className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          ref={menuTriggerRef}
          type="button"
          className="hidden size-11 place-items-center rounded-xl border border-white/10 bg-white/[0.06] text-white shadow-inner transition hover:border-copper-light/40 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper-light max-[820px]:grid"
          onClick={() => setMenuOpen((isOpen) => !isOpen)}
          aria-label="Open navigation menu"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
        >
          <Menu size={26} />
        </button>
      </div>

      {/* Mobile Overlay */}
      <div
        onClick={closeMenu}
        className={`fixed inset-0 z-[60] bg-deep-teal/80 backdrop-blur-md transition-opacity duration-300 min-[821px]:hidden ${
          menuOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
        aria-hidden="true"
      />

      {/* Mobile Slide-in Navigation */}
      <aside
        ref={menuPanelRef}
        id="mobile-navigation"
        className={`fixed right-0 top-0 z-[70] flex h-dvh w-[86%] max-w-[370px] flex-col overflow-y-auto overscroll-contain rounded-l-[28px] border-l border-white/10 bg-teal-panel text-white shadow-2xl shadow-black/40 transition-[clip-path] duration-300 ease-in-out min-[821px]:hidden ${
          menuOpen
            ? "pointer-events-auto [clip-path:inset(0)]"
            : "pointer-events-none [clip-path:inset(0_0_0_100%)]"
        }`}
        aria-label="Mobile navigation"
        aria-hidden={!menuOpen}
        inert={!menuOpen}
      >
        {/* Drawer Header */}
        <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-5">
          <Link
            href="/"
            className="flex items-center text-white"
            onClick={closeMenu}
          >
            <Image
              src="/nexlite-logo.png"
              alt="Nexlite Wires & Cables"
              width={1513}
              height={911}
              priority
              className="h-[54px] w-auto object-contain"
            />
          </Link>

          <button
            ref={menuCloseRef}
            type="button"
            onClick={closeMenu}
            className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/[0.06] text-slate-200 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper-light"
            aria-label="Close navigation menu"
          >
            <X size={25} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav
          className="flex flex-1 flex-col gap-2 p-5"
          aria-label="Mobile main navigation"
        >
          <span className="mb-3 text-[11px] font-bold tracking-[2px] text-slate-500">
            MENU
          </span>

          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={closeMenu}
              tabIndex={menuOpen ? 0 : -1}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={`rounded-2xl px-4 py-3.5 text-[15px] font-semibold transition-colors hover:bg-white/10 hover:text-copper-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-copper-light ${
                isActive(link.href)
                  ? "bg-white/10 text-copper-light"
                  : "text-slate-200"
              }`}
            >
              {link.name}
            </Link>
          ))}
        </nav>
        {/* Drawer Footer */}
        <div className="border-t border-white/10 p-5">
          <Link
            href="/contact"
            onClick={closeMenu}
            tabIndex={menuOpen ? 0 : -1}
            className="group flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-copper to-indigo-700 px-5 text-[14px] font-bold text-white shadow-lg shadow-copper/20 transition hover:-translate-y-0.5 hover:shadow-xl"
          >
            Get in touch <ArrowUpRight size={16} />
          </Link>

          <p className="mt-4 text-center text-[11px] text-slate-500">
            Nexlite Wires & Cables
          </p>
          <Link
            href="/admin/login"
            onClick={closeMenu}
            tabIndex={menuOpen ? 0 : -1}
            className="mt-4 block text-center text-xs font-medium text-slate-400 underline decoration-white/20 underline-offset-4 transition hover:text-white"
          >
            Team sign in
          </Link>
        </div>
      </aside>
    </header>
  );
}
