import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { useAppStore } from "../../store/useAppStore";
import Button from "../ui/Button";
import { CloseIcon, MenuIcon, MoonIcon, SunIcon } from "../ui/Icons";

const LINKS = [
  { label: "Home", to: "/", id: "home" },
  { label: "Explore", to: "/explore", id: "explore" },
  { label: "Features", to: "/#features", id: "features" },
  { label: "About", to: "/about", id: "about" },
];

// Which nav item is active for the current URL
function activeId({ pathname, hash }) {
  if (pathname.startsWith("/explore")) return "explore";
  if (pathname.startsWith("/about")) return "about";
  if (pathname === "/") return hash === "#features" ? "features" : "home";
  return null;
}

function ThemeToggle() {
  const dark = useAppStore((s) => s.theme === "dark");
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      onClick={toggleTheme}
      className="relative flex h-8 w-[3.75rem] shrink-0 items-center rounded-full border border-line bg-pan p-[3px] before:absolute before:-inset-2 before:content-['']"
    >
      <span
        aria-hidden="true"
        className={`absolute left-[3px] top-[3px] size-6 rounded-full bg-ink transition-transform duration-300 ${
          dark ? "translate-x-[1.75rem]" : "translate-x-0"
        }`}
      />
      <span
        className={`relative grid size-6 place-items-center transition-colors ${dark ? "text-mut" : "text-bg"}`}
      >
        <SunIcon size={15} />
      </span>
      <span
        className={`relative ml-auto grid size-6 place-items-center transition-colors ${dark ? "text-bg" : "text-mut"}`}
      >
        <MoonIcon size={15} />
      </span>
    </button>
  );
}

/** Sticky site header. Desktop: wordmark, centred links, actions. Phones: wordmark and menu button. */
export default function Header() {
  const location = useLocation();
  const current = activeId(location);
  const [menuOpen, setMenuOpen] = useState(false);

  // Lock page scroll behind the open menu; Escape closes it; leaving phone width closes it
  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = () => setMenuOpen(false);
    const onKeyDown = (e) => e.key === "Escape" && close();
    const onResize = () => window.innerWidth >= 820 && close();
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [menuOpen]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="gutter grid h-(--header-h) grid-cols-[1fr_auto] items-center app:grid-cols-[1fr_auto_1fr]">
          <Link
            to="/"
            onClick={() => setMenuOpen(false)}
            className="justify-self-start font-sans text-xl font-bold tracking-tight text-ink app:text-2xl"
          >
            VESALIUS3D
          </Link>

          <nav
            aria-label="Main"
            className="hidden h-full items-stretch gap-[clamp(1.5rem,3.6vw,3.25rem)] app:flex"
          >
            {LINKS.map(({ label, to, id }) => (
              <Link
                key={id}
                to={to}
                aria-current={current === id ? "page" : undefined}
                className={`relative flex items-center font-sans text-xs font-bold uppercase tracking-wide transition-colors hover:text-ink ${
                  current === id
                    ? "text-ink after:absolute after:inset-x-0 after:bottom-[calc(var(--header-h)*0.14)] after:h-px after:bg-ink after:content-['']"
                    : "text-mut"
                }`}
              >
                {label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-4 justify-self-end app:flex">
            <ThemeToggle />
            <Button to="/explore" size="sm">
              Get started
            </Button>
          </div>

          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className="-mr-2 grid size-11 place-items-center justify-self-end text-ink app:hidden"
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}                                     
          </button>
        </div>
      </header>

      {/* Phone menu: full-screen under the header. Outside <header> because its blur would trap a fixed child. */}
      <div
        id="mobile-menu"
        hidden={!menuOpen}
        className="gutter fixed inset-x-0 bottom-0 top-(--header-h) z-30 flex flex-col gap-2 overflow-y-auto bg-bg pb-8 pt-4 app:hidden"
      >
        <nav aria-label="Main" className="flex flex-col">
          {LINKS.map(({ label, to, id }) => (
            <Link
              key={id}
              to={to}
              onClick={() => setMenuOpen(false)}
              aria-current={current === id ? "page" : undefined}
              className={`border-b border-line py-4 font-sans text-2xl font-bold uppercase tracking-tight ${
                current === id ? "text-ink" : "text-mut"
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-4 flex items-center justify-between">
          <ThemeToggle />
          <Button to="/explore" size="md" onClick={() => setMenuOpen(false)}>
            Get started
          </Button>
        </div>
      </div>
    </>
  );
}
