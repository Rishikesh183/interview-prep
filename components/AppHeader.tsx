"use client";

import { ChevronDown, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useShortcutsDialog } from "./app/ShortcutsDialog";
import { ThemeToggle } from "./app/ThemeToggle";
import { AccountMenu } from "./auth/AccountMenu";

const PRIMARY = [
  { href: "/", label: "Problems" },
  { href: "/learn", label: "Learn" },
  { href: "/sandbox", label: "Sandbox" },
  { href: "/leaderboard", label: "Leaderboard" },
];
const YOU = [
  { href: "/progress", label: "Progress" },
  { href: "/history", label: "History" },
  { href: "/settings", label: "Settings" },
];

const isCurrent = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

/**
 * Site navigation: one <nav> tree at every size. It is an inline row when everything fits,
 * otherwise the links collapse into a native popover opened by the Menu button. The layout is
 * chosen by measuring the row (no fixed breakpoint), and "You" is a nested group that is a popover
 * when inline and a disclosure when collapsed.
 */
export function AppHeader() {
  const pathname = usePathname();
  const header = useRef<HTMLElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const sub = useRef<HTMLUListElement>(null);
  const subTrigger = useRef<HTMLButtonElement>(null);
  const openShortcuts = useShortcutsDialog((s) => s.setOpen);
  const youActive = YOU.some((l) => isCurrent(pathname, l.href));

  // Load the popover polyfill only where the browser lacks native support.
  useEffect(() => {
    if (!Object.hasOwn(HTMLElement.prototype, "popover")) void import("@oddbird/popover-polyfill");
  }, []);

  useLayoutEffect(() => {
    const h = header.current;
    const row = inner.current;
    const menu = list.current;
    const submenu = sub.current;
    const trigger = subTrigger.current;
    if (!h || !row || !menu || !submenu || !trigger) return;

    let wide = false;
    let lastWidth = 0;
    const isOpen = (el: Element) => el.matches(":is(:popover-open, .\\:popover-open)");

    const layout = (force = false) => {
      const width = h.clientWidth;
      // While collapsed, only remeasure when the header grew; avoids layout thrash on shrink.
      if (!wide && !force && width <= lastWidth) {
        lastWidth = width;
        return;
      }
      lastWidth = width;
      const wasOpen = !wide && isOpen(menu);
      h.classList.add("is-measuring", "is-wide");
      const fits = row.scrollWidth <= row.clientWidth;
      requestAnimationFrame(() => h.classList.remove("is-measuring"));
      wide = fits;
      if (fits) {
        menu.removeAttribute("popover");
        submenu.setAttribute("popover", "auto");
        submenu.hidden = false;
      } else {
        h.classList.remove("is-wide");
        if (!menu.hasAttribute("popover")) menu.setAttribute("popover", "auto");
        if (wasOpen && !isOpen(menu)) menu.showPopover();
        submenu.removeAttribute("popover");
        submenu.hidden = true;
      }
      trigger.setAttribute("aria-expanded", "false");
    };

    // Wide layout: the native toggle event drives aria-expanded, and browsers without anchor
    // positioning get the submenu placed under its trigger from script.
    const onToggle = (e: Event) => {
      const open = (e as ToggleEvent).newState === "open";
      trigger.setAttribute("aria-expanded", String(open));
      if (open && !CSS.supports("position-area", "block-end")) {
        const t = trigger.getBoundingClientRect();
        const s = submenu.getBoundingClientRect();
        let top = t.bottom + 8;
        if (top + s.height > innerHeight) top = t.top - s.height - 8;
        const left = Math.min(Math.max(0, t.left), innerWidth - s.width);
        submenu.style.top = `${top}px`;
        submenu.style.left = `${left}px`;
      }
    };
    // Close the inline submenu when focus leaves its list item.
    const item = submenu.parentElement!;
    const onFocusOut = (e: FocusEvent) => {
      const next = e.relatedTarget as Node | null;
      if (wide && next && !item.contains(next) && isOpen(submenu)) submenu.hidePopover();
    };

    submenu.addEventListener("toggle", onToggle);
    item.addEventListener("focusout", onFocusOut);
    const ro = new ResizeObserver(() => layout());
    ro.observe(h);
    ro.observe(menu);
    layout(true);
    return () => {
      ro.disconnect();
      submenu.removeEventListener("toggle", onToggle);
      item.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  /** Collapsed layout: the "You" group is a disclosure toggled with `hidden`. */
  const toggleCollapsedGroup = () => {
    const h = header.current;
    const submenu = sub.current;
    if (!h || !submenu || h.classList.contains("is-wide")) return;
    submenu.hidden = !submenu.hidden;
    subTrigger.current?.setAttribute("aria-expanded", String(!submenu.hidden));
  };

  /** Client-side navigation doesn't reload the page, so close open menus after a click. */
  const closeMenus = () => {
    for (const el of [list.current, sub.current])
      if (el?.matches(":is(:popover-open, .\\:popover-open)")) el.hidePopover();
  };

  const link = (l: { href: string; label: string }) => (
    <li key={l.href}>
      <Link
        href={l.href}
        aria-current={isCurrent(pathname, l.href) ? "page" : undefined}
        className="nav-link"
        onClick={closeMenus}
      >
        {l.label}
      </Link>
    </li>
  );

  return (
    <header ref={header} className="site-header">
      <div ref={inner} className="header-inner">
        <Link href="/" className="site-logo" aria-label="SysDesign Arena, home">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="site-logo-mark">
            <rect x="2.5" y="3" width="8" height="6" rx="1.6" />
            <rect x="13.5" y="15" width="8" height="6" rx="1.6" />
            <rect x="2.5" y="15" width="8" height="6" rx="1.6" />
            <path d="M6.5 9v6M10.5 18h3M10.5 6h4.5a2.5 2.5 0 0 1 2.5 2.5V15" fill="none" />
          </svg>
          <span>SysDesign Arena</span>
        </Link>

        <nav className="site-nav" aria-label="Primary">
          <button
            type="button"
            className="menu-button"
            popoverTarget="site-menu"
            popoverTargetAction="toggle"
            aria-controls="site-menu"
          >
            <Menu aria-hidden="true" className="size-4" />
            <span>Menu</span>
          </button>
          <ul ref={list} id="site-menu" className="site-menu" popover="auto">
            {PRIMARY.map(link)}
            <li className="nav-group">
              <button
                ref={subTrigger}
                type="button"
                className="nav-link nav-group-trigger"
                aria-expanded="false"
                aria-controls="you-menu"
                popoverTarget="you-menu"
                data-active={youActive || undefined}
                onClick={toggleCollapsedGroup}
              >
                You
                <ChevronDown aria-hidden="true" className="size-3.5" />
              </button>
              <ul ref={sub} id="you-menu" className="nav-group-list">
                {YOU.map(link)}
                <li>
                  <button
                    type="button"
                    className="nav-link"
                    onClick={() => {
                      closeMenus();
                      openShortcuts(true);
                    }}
                  >
                    Keyboard shortcuts <kbd className="nav-kbd">?</kbd>
                  </button>
                </li>
              </ul>
            </li>
          </ul>
        </nav>

        <div className="header-actions">
          <AccountMenu />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
