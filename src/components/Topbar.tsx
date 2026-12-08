"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type KeyboardEvent } from "react";
import { usePathname } from "next/navigation";
import { ArrowUpRight, AtSign, Github, Linkedin } from "lucide-react";
import Wordmark from "@/components/Wordmark";
import { lockPageScroll } from "@/lib/scroll-lock";
import { SHOW_CATALOGUE, SHOW_PRICING_LINKS } from "@/config/navigation";
import styles from "./Topbar.module.css";

const NAV_ITEMS = [
  { id: "home", label: "Home", href: "/#top" },
  ...(SHOW_CATALOGUE ? [{ id: "catalogue", label: "3D Catalogue", href: "/catalogue" }] : []),
  ...(SHOW_PRICING_LINKS ? [{ id: "pricing", label: "Pricing", href: "/pricing" }] : []),
  { id: "contact", label: "Contact", href: "/contact" },
];

export default function Topbar() {
  const pathname = usePathname();
  const headerRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const focusFirst = useRef(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeId, setActiveId] = useState(pathname === "/" ? "home" : pathname.slice(1));
  const darkPage = pathname === "/catalogue" || pathname === "/pricing" || pathname === "/contact";

  const closeMenu = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => { closeMenu(); }, [pathname, closeMenu]);

  // Cache section nodes per route; one scheduled frame batches all geometry reads.
  // Theme updates go directly to CSS, so scrolling doesn't rerender the menu tree.
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const work = document.getElementById("work");
    const services = document.getElementById("services") || document.getElementById("curriculum");
    const stack = document.getElementById("stack");
    let frame: number | null = null;
    let lastDarkness = -1;
    let lastY = window.scrollY;
    const update = () => {
      frame = null;
      const y = window.scrollY;
      header.dataset.scrolled = String(y > 30);
      // Slide the nav away while scrolling down; bring it back on any scroll up
      // (and always near the top). A few px of slack ignores jitter.
      if (y < 80) header.dataset.hidden = "false";
      else if (y > lastY + 4) header.dataset.hidden = "true";
      else if (y < lastY - 4) header.dataset.hidden = "false";
      if (Math.abs(y - lastY) > 4 || y < 80) lastY = y;
      let darkness = darkPage ? 1 : 0;
      let section = pathname === "/" ? "home" : pathname.slice(1);
      if (!darkPage) {
        const workRect = work?.getBoundingClientRect();
        const servicesRect = services?.getBoundingClientRect();
        const stackRect = stack?.getBoundingClientRect();
        // Any dark section (data-nav-dark) under the nav flips it to light-on-dark.
        for (const dark of document.querySelectorAll<HTMLElement>("[data-nav-dark='true']")) {
          const r = dark.getBoundingClientRect();
          if (r.top <= 60 && r.bottom > 60) { darkness = 1; break; }
        }
        // A dark #work section (data-nav-dark) keeps the nav dark; only the old
        // light, pinned Work section fades the nav by scroll progress.
        if (work?.dataset.navDark === "true") {
          if (workRect && workRect.top <= 60 && workRect.bottom > 60) darkness = 1;
        } else if (workRect && workRect.top <= 0 && workRect.bottom > 0) {
          const runway = workRect.height - window.innerHeight;
          if (runway > 0 && window.innerWidth >= 768) {
            const progress = Math.min(1, Math.max(0, -workRect.top / runway));
            darkness = Math.min(1, Math.max(0, (progress - .35) / .4));
          }
        }
        if (servicesRect && servicesRect.top <= 60 && servicesRect.bottom > 0) darkness = 1;
        if (stackRect && stackRect.top <= 60 && stackRect.bottom > 0) darkness = Math.min(1, Math.max(0, (stackRect.bottom - 20) / 100));
        for (const [id, rect] of [["work", workRect], ["services", servicesRect], ["stack", stackRect]] as const) {
          if (rect && rect.top <= window.innerHeight * .35 && rect.bottom > 0) section = id;
        }
      }
      setActiveId(previous => previous === section ? previous : section);
      if (Math.abs(darkness - lastDarkness) < .005) return;
      lastDarkness = darkness;
      const dark = darkness > .5;
      // Monochrome: near-black ink on light sections, white on dark ones.
      const ink = Math.round(10 + 245 * darkness);
      header.style.setProperty("--nav-title-color", `rgb(${ink},${ink},${ink})`);
      header.style.setProperty("--nav-surface", dark ? "#0a0a0ab8" : "#f5f5f5cc");
      header.style.setProperty("--nav-border", dark ? "#ffffff1a" : "#0000001a");
      header.style.setProperty("--nav-shadow", dark ? "0 4px 20px #0004" : "0 1px 5px #1b4c7814");
    };
    const schedule = () => { if (frame === null) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname, darkPage]);

  useEffect(() => {
    if (!isOpen) return;
    const releaseScroll = lockPageScroll();
    if (focusFirst.current) {
      menuRef.current?.querySelector<HTMLAnchorElement>("nav a")?.focus();
      focusFirst.current = false;
    }
    const outside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) closeMenu();
    };
    const keyboard = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(true);
      } else if (event.key === "Tab") {
        const items = menuRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled),a[href]");
        if (!items?.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && (document.activeElement === first || !menuRef.current?.contains(document.activeElement))) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !menuRef.current?.contains(document.activeElement))) {
          event.preventDefault(); first.focus();
        }
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keyboard);
    return () => {
      releaseScroll();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keyboard);
    };
  }, [isOpen, closeMenu]);

  const handleNavClick = (href: string, event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    closeMenu();
    if (pathname !== "/" || !href.startsWith("/#")) return;
    const target = document.getElementById(href.slice(2));
    if (!target) return;
    event.preventDefault();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Run after the menu's scroll lock is released.
    requestAnimationFrame(() => {
      if (href === "/#top") window.scrollTo({ top: 0, behavior: reduceMotion ? "instant" : "smooth" });
      else target.scrollIntoView({ behavior: reduceMotion ? "instant" : "smooth" });
      window.history.pushState(null, "", href === "/#top" ? "/" : href.slice(1));
      const oldTabIndex = target.getAttribute("tabindex");
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
      if (oldTabIndex === null) target.removeAttribute("tabindex");
      else target.setAttribute("tabindex", oldTabIndex);
    });
  };

  const handleTriggerKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (isOpen) menuRef.current?.querySelector<HTMLAnchorElement>("nav a")?.focus();
      else { focusFirst.current = true; setIsOpen(true); }
    }
  };

  return (
    <header ref={headerRef} className={styles.header} data-page-dark={darkPage}>
      <div className={styles.backdrop} data-open={isOpen} aria-hidden="true" onClick={() => closeMenu(true)} />
      <div className={styles.row}>
        <div className={styles.brand}>
          <a href="/" aria-label="Danish Syazwan Portfolio Home" onClick={event => handleNavClick("/#top", event)}>
            <Wordmark className={styles.logo} />
          </a>
        </div>

        <div className={styles.slot}>
          {/* Top of page (desktop): links laid out as a type column. Hidden via CSS once scrolled. */}
          <nav className={styles.inline} aria-label="Primary navigation">
            {NAV_ITEMS.map(item => <a key={item.id} href={item.href} className={styles.inlineLink}
              aria-current={activeId === item.id ? item.href.startsWith("/#") ? "location" : "page" : undefined}
              onClick={event => handleNavClick(item.href, event)}>
              <span className={styles.roll} data-text={item.label}><span>{item.label}</span></span>
            </a>)}
          </nav>

          {/* Scrolled (desktop) and mobile: the column folds into a MENU toggle with a panel. */}
          <div ref={menuRef} className={styles.menu} data-open={isOpen} role={isOpen ? "dialog" : undefined} aria-modal={isOpen ? true : undefined} aria-label={isOpen ? "Site menu" : undefined}>
            <button ref={triggerRef} type="button" className={styles.trigger} aria-expanded={isOpen} aria-controls="site-navigation-panel"
              aria-label={isOpen ? "Close menu" : "Open menu"} onClick={() => setIsOpen(previous => !previous)} onKeyDown={handleTriggerKey}>
              <span className={styles.triggerMark} aria-hidden="true" />
              <span className={styles.roll} data-text={isOpen ? "Close" : "Menu"}><span>{isOpen ? "Close" : "Menu"}</span></span>
            </button>
            <div id="site-navigation-panel" className={styles.disclosure} inert={!isOpen}>
              <div className={styles.menuScroll} data-lenis-prevent>
                <nav className={styles.links} aria-label="Site menu">
                  {NAV_ITEMS.map(item => <a key={item.id} href={item.href} className={styles.navLink}
                    aria-current={activeId === item.id ? item.href.startsWith("/#") ? "location" : "page" : undefined}
                    onClick={event => handleNavClick(item.href, event)}>
                    <span>{item.label}</span><ArrowUpRight className={styles.navArrow} size={20} aria-hidden="true" />
                  </a>)}
                </nav>
                <div className={styles.contactLinks}>
                  <p className={styles.email}>danish.syazwan2005@gmail.com</p>
                  <div className={styles.socialLinks}>
                    <a href="https://github.com/dnishsyzwn" target="_blank" rel="noopener noreferrer" aria-label="GitHub (opens in a new tab)" title="GitHub" onClick={() => closeMenu()}><Github size={18} aria-hidden="true" /></a>
                    <a href="https://www.linkedin.com/in/danish-syazwan-109725339/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn (opens in a new tab)" title="LinkedIn" onClick={() => closeMenu()}><Linkedin size={18} aria-hidden="true" /></a>
                    {/* Threads' mark is a stylised "@", so AtSign keeps it in the same outline family. */}
                    <a href="https://www.threads.com/@dnishdev" target="_blank" rel="noopener noreferrer" aria-label="Threads (opens in a new tab)" title="Threads" onClick={() => closeMenu()}><AtSign size={18} aria-hidden="true" /></a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.cta}>
          <a href="/contact" onClick={() => closeMenu()}>
            <span className={styles.roll} data-text="Let's Talk"><span>Let&apos;s Talk</span></span>
            <ArrowUpRight className={styles.ctaArrow} aria-hidden="true" />
          </a>
        </div>
      </div>
    </header>
  );
}
