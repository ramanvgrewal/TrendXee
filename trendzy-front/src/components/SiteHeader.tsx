import { useWeeklyBrandPick, WeeklyPickLabel, WeeklyPickLink } from "@/components/WeeklyBrandPick";
import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, m, useMotionValueEvent, useScroll } from "framer-motion";
import { ChevronDown, LayoutGrid, LogOut, Mail, Bookmark } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeIcon, ThemeToggle, useTheme } from "@/components/ThemeToggle";
import { SearchButton, SearchDialog } from "@/components/SearchDialog";
import { Snowfall, SnowToggle } from "@/motion/Snowfall";
import { AuthModal } from "@/components/AuthModal";
import { ContactDialog } from "@/components/ContactDialog";
import { InstagramLink } from "@/components/InstagramLink";
import { ctaClass } from "@/components/Cta";
import { Magnetic } from "@/motion/Magnetic";
import { ease, spring } from "@/motion/tokens";
import { businessApiFetch } from "@/lib/api";
import { currentUserQuery, type CurrentUser } from "@/lib/user";
import { brandDirectoryQuery, byHype, laneSummaryQuery, type LaneSummary } from "@/lib/edit";
import { aesthetics } from "@/lib/mock-data";
import { laneLabel } from "@/lib/format";

type NavKey = "lanes" | "brands" | "about" | "archive" | "journal" | null;

function activeKey(pathname: string): NavKey {
  if (pathname === "/lanes" || pathname.startsWith("/aesthetic/")) return "lanes";
  if (pathname === "/brands" || pathname.startsWith("/brand/")) return "brands";
  if (pathname === "/about") return "about";
  if (pathname === "/archive") return "archive";
  if (pathname.startsWith("/journal")) return "journal";
  return null;
}

/**
 * Sticky header. Transparent and borderless while it sits on top of the
 * page; after ~8px of scroll it gains paper, blur and a hairline. The state
 * flips only when crossing the threshold, never per scroll frame.
 */
export function SiteHeader() {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const [authOpen, setAuthOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [lanesOpen, setLanesOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { data: user } = useQuery(currentUserQuery);
  const active = activeKey(pathname);

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => {
    const next = y > 8;
    if (next !== scrolled) setScrolled(next);
  });

  const handleLogout = async () => {
    await businessApiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    await queryClient.invalidateQueries({ queryKey: currentUserQuery.queryKey });
    window.location.reload();
  };

  return (
    <>
    <header
      style={{ viewTransitionName: "site-header" }}
      className={`sticky top-0 z-40 border-b bg-paper/92 backdrop-blur-xl backdrop-saturate-150 transition-[border-color,box-shadow] duration-300 ${
        scrolled ? "border-ink/15 shadow-[0_10px_30px_-24px_hsl(var(--shadow-color)/0.5)]" : "border-ink/10"
      }`}
    >
      <Snowfall />
      <div className="relative z-[1] mx-auto grid h-16 w-full max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-5 sm:px-8">
        {/* Left: sections on desktop, search on phones */}
        <div className="flex min-w-0 items-center">
          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            <NavLink to="/" hash="edit" label="Winter edit" />
            <LanesMenu active={active === "lanes"} />
            <BrandsMenu active={active === "brands"} />
            <NavLink to="/" hash="heat" label="Hype" />
            <NavLink to="/journal" label="Journal" active={active === "journal"} />
          </nav>
          <div className="flex items-center lg:hidden">
            <SearchButton onClick={() => setSearchOpen(true)} />
            <Sheet open={lanesOpen} onOpenChange={setLanesOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  aria-label="Lanes"
                  className={`inline-flex h-12 w-11 flex-col items-center justify-center gap-0.5 ${active === "lanes" ? "text-clay-ink" : "text-ink"}`}
                >
                  <LayoutGrid aria-hidden className="size-[18px]" strokeWidth={1.8} />
                  <span className="text-[10px] font-semibold leading-none">Lanes</span>
                </button>
              </SheetTrigger>
              <LanesSheet onNavigate={() => setLanesOpen(false)} />
            </Sheet>
          </div>
        </div>

        {/* Centre: the masthead */}
        <Link to="/" aria-label="TrendXee home" className="justify-self-center whitespace-nowrap font-display text-[clamp(1.55rem,2.4vw,2rem)] font-bold leading-none tracking-[-0.03em]">
          Trend<span className="text-[var(--signal)]">X</span>ee
        </Link>

        {/* Right: tools */}
        <div className="flex items-center justify-end gap-1 sm:gap-2">
          <div className="hidden lg:block">
            <SearchButton onClick={() => setSearchOpen(true)} />
          </div>
          <SnowToggle />
          <ThemeToggle />
          <div className="hidden lg:block">
            {user ? (
              <ProfileMenu user={user} onContact={() => setContactOpen(true)} onLogout={handleLogout} />
            ) : (
              <button type="button" onClick={() => setAuthOpen(true)} className="ml-1 inline-flex min-h-10 items-center border border-ink px-4 text-[15px] font-medium transition-colors hover:bg-ink hover:text-paper">
                Sign in
              </button>
            )}
          </div>
          <div className="lg:hidden">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                className="relative grid size-11 place-items-center rounded-full text-ink hover:bg-ink/[0.06]"
              >
                <span className="relative block h-3 w-5">
                  <m.span
                    className="absolute left-0 top-0 block h-[1.5px] w-full rounded-full bg-current"
                    animate={menuOpen ? { y: 5.25, rotate: 45 } : { y: 0, rotate: 0 }}
                    transition={spring.tactile}
                  />
                  <m.span
                    className="absolute bottom-0 left-0 block h-[1.5px] w-full rounded-full bg-current"
                    animate={menuOpen ? { y: -5.25, rotate: -45 } : { y: 0, rotate: 0 }}
                    transition={spring.tactile}
                  />
                </span>
              </button>
            </SheetTrigger>
            <MobileMenu
              user={user}
              onNavigate={() => setMenuOpen(false)}
              onSignIn={() => {
                setMenuOpen(false);
                setAuthOpen(true);
              }}
              onContact={() => {
                setMenuOpen(false);
                setContactOpen(true);
              }}
              onLogout={handleLogout}
            />
          </Sheet>
          </div>
        </div>
      </div>

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
      <ContactDialog open={contactOpen} onOpenChange={setContactOpen} user={user} />
    </header>
    </>
  );
}

function NavLink({ to, hash, label, active = false }: { to: "/" | "/about" | "/archive" | "/journal" | "/contact" | "/brands"; hash?: string; label: string; active?: boolean }) {
  return (
    <Link
      to={to}
      hash={hash}
      aria-current={active ? "page" : undefined}
      className={`group/nav relative inline-flex h-10 items-center px-3 text-[15px] font-medium transition-colors ${active ? "text-ink" : "text-ink/70 hover:text-ink"}`}
    >
      <span className="relative">
        {label}
        <span className={`absolute -bottom-1 left-0 h-px w-full origin-left bg-ink transition-transform duration-300 ease-out ${active ? "scale-x-100" : "scale-x-0 group-hover/nav:scale-x-100"}`} />
      </span>
    </Link>
  );
}

const piecesLabel = (n?: number) => `${(n ?? 0).toLocaleString("en-IN")} ${n === 1 ? "piece" : "pieces"}`;

type Lane = { id: string; name: string; summary?: LaneSummary };

/** The lanes, biggest first once their counts load (lanes with no labels drop out); in the usual order until then. */
function useLanes(enabled: boolean): Lane[] {
  const { data } = useQuery({ ...laneSummaryQuery, enabled });
  if (!data?.length) return aesthetics.map((a) => ({ id: a.id, name: laneLabel(a.name) }));
  return data.flatMap((summary) => {
    const lane = aesthetics.find((a) => a.id === summary.id);
    return lane ? [{ id: lane.id, name: laneLabel(lane.name), summary }] : [];
  });
}

const brandsLabel = (n: number) => `${n} ${n === 1 ? "brand" : "brands"}`;

/** Every lane with its brand count; each opens the lane's labels. */
function LanesMenu({ active }: { active: boolean }) {
  const [open, setOpen] = useState(false);
  const lanes = useLanes(open);
  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <Magnetic max={4}>
        <DropdownMenuTrigger
          className={`group/nav relative inline-flex h-10 items-center gap-1 px-3 text-[15px] font-medium outline-none transition-colors data-[state=open]:text-ink ${
            active ? "text-ink" : "text-ink/70 hover:text-ink"
          }`}
        >
          <span className="relative">Lanes</span>
          <ChevronDown className="relative size-3.5 transition-transform duration-300 group-data-[state=open]/nav:rotate-180" />
        </DropdownMenuTrigger>
      </Magnetic>
      <DropdownMenuContent align="start" sideOffset={10} className="w-[30rem] rounded-[20px] border-0 bg-raised p-3 shadow-lift data-[state=open]:duration-200">
        <div className="grid grid-cols-2 gap-1">
          {lanes.map((lane) => (
            <DropdownMenuItem key={lane.id} asChild className="rounded-xl p-0 focus:bg-ink/[0.05]">
              <Link to="/aesthetic/$id" params={{ id: lane.id }} className="flex flex-col items-start px-3 py-2.5 text-left">
                <span className="font-display text-lg leading-tight">{lane.name}</span>
                <span className="truncate text-[12px] text-ink/70">
                  {lane.summary ? `${brandsLabel(lane.summary.brands)}, ${piecesLabel(lane.summary.pieces)}` : " "}
                </span>
              </Link>
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Phones: the lanes in a drawer from the left, next to search. Each shows its brand count and top labels. */
function LanesSheet({ onNavigate }: { onNavigate: () => void }) {
  // The drawer mounts only while open, so the counts load when it is first opened.
  const lanes = useLanes(true);
  return (
    <SheetContent side="left" aria-describedby={undefined} className="fibre flex h-dvh w-full flex-col overflow-y-auto overscroll-contain border-r border-border bg-raised p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:max-w-md">
      <SheetTitle className="sr-only">Lanes</SheetTitle>
      <div className="flex h-16 items-center px-6 eyebrow text-ink/70">Lanes</div>
      <nav aria-label="Lanes" className="flex flex-1 flex-col px-6 pb-8">
        <ul className="border-t border-border">
          {lanes.map((lane) => (
            <li key={lane.id}>
              <Link to="/aesthetic/$id" params={{ id: lane.id }} onClick={onNavigate} className="block border-b border-border py-3.5 active:text-clay">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-display text-[1.75rem] font-bold leading-tight tracking-[-0.02em]">{lane.name}</span>
                  {lane.summary && <span className="shrink-0 text-[13px] tabular-nums text-ink/60">{brandsLabel(lane.summary.brands)}</span>}
                </span>
                {lane.summary && lane.summary.top.length > 0 && (
                  <span className="mt-0.5 block truncate text-[13px] text-ink/65">{lane.summary.top.join(", ")}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
        <Link to="/brands" onClick={onNavigate} className={`${ctaClass("outline", "lg")} mt-6 w-full`}>
          All brands
        </Link>
      </nav>
    </SheetContent>
  );
}

/** The brands with the highest hype, and the ways to every brand. Loads when first opened. */
function BrandsMenu({ active }: { active: boolean }) {
  const weekly = useWeeklyBrandPick();
  const [open, setOpen] = useState(false);
  const { data, isError } = useQuery({ ...brandDirectoryQuery, enabled: open });
  const top = data ? byHype(data.brands).slice(0, 10) : [];
  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <Magnetic max={4}>
        <DropdownMenuTrigger
          className={`group/nav relative inline-flex h-10 items-center gap-1 px-3 text-[15px] font-medium outline-none transition-colors data-[state=open]:text-ink ${
            active ? "text-ink" : "text-ink/70 hover:text-ink"
          }`}
        >
          <span className="relative">Brands</span>
          <ChevronDown className="relative size-3.5 transition-transform duration-300 group-data-[state=open]/nav:rotate-180" />
        </DropdownMenuTrigger>
      </Magnetic>
      <DropdownMenuContent
        align="start"
        sideOffset={10}
        className="w-[30rem] rounded-[20px] border-0 bg-raised p-3 shadow-lift data-[state=open]:duration-200"
      >
        {weekly && <DropdownMenuItem asChild>
          <Link to="/brand/$name" params={{ name: weekly.brand }} className="flex min-h-12 items-center justify-between px-3">
            <span><span className="block text-xs font-semibold text-clay-ink">TrendXee pick of the week</span><span className="font-display text-xl">{weekly.brand}</span></span>
            <span aria-hidden>→</span>
          </Link>
        </DropdownMenuItem>}
        <p className="px-3 pb-2 pt-1 text-[13px] font-semibold text-ink/60">Highest hype right now</p>
        {top.length > 0 ? (
          <div className="grid grid-cols-2 gap-1">
            {top.map((b, i) => (
              <DropdownMenuItem key={b.brand} asChild className="rounded-xl p-0 focus:bg-ink/[0.05]">
                <Link to="/brand/$name" params={{ name: b.brand }} className="flex items-baseline gap-3 px-3 py-2.5">
                  <span className="w-5 shrink-0 text-[12px] font-semibold tabular-nums text-clay-ink">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-display text-lg leading-tight">{b.brand}</span>
                    <WeeklyPickLabel brand={b.brand} />
                    <span className="block text-[12px] text-ink/70">{piecesLabel(b.pieces)}</span>
                  </span>
                </Link>
              </DropdownMenuItem>
            ))}
          </div>
        ) : isError ? (
          <p className="px-3 py-2 text-[13px] text-ink/70">The list didn't load. Every brand is one click below.</p>
        ) : (
          <div className="grid grid-cols-2 gap-1" aria-hidden>
            {Array.from({ length: 10 }, (_, i) => <div key={i} className="mx-3 my-2.5 h-9 animate-pulse rounded-md bg-ink/[0.06]" />)}
          </div>
        )}
        <DropdownMenuSeparator className="my-2 bg-border" />
        <DropdownMenuItem asChild className="rounded-xl focus:bg-ink/[0.05]">
          <Link to="/brands" className="flex items-center justify-between px-3 py-2 text-[13px] font-semibold">
            All brands, A to Z <span aria-hidden>→</span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="rounded-xl focus:bg-ink/[0.05]">
          <Link to="/brands" search={{ order: "hype" }} className="flex items-center justify-between px-3 py-2 text-[13px] font-semibold">
            Every brand by hype <span aria-hidden>→</span>
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Avatar({ user, size = "size-7" }: { user: CurrentUser; size?: string }) {
  return user.picture ? (
    <img src={user.picture} alt="" referrerPolicy="no-referrer" className={`${size} rounded-full object-cover`} />
  ) : (
    <span className={`${size} grid place-items-center rounded-full bg-ink font-display text-xs italic text-paper`}>
      {user.name ? user.name.charAt(0).toUpperCase() : "T"}
    </span>
  );
}

function ProfileMenu({ user, onContact, onLogout }: { user: CurrentUser; onContact: () => void; onLogout: () => void }) {
  const { theme, toggle } = useTheme();
  const first = user.name ? user.name.split(" ")[0] : "Profile";
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label="Account menu"
        className="group flex h-9 items-center gap-2 rounded-full border border-ink/15 py-1 pl-1 pr-3 text-[13px] font-semibold outline-none transition-colors hover:border-ink/40 data-[state=open]:border-ink/40"
      >
        <Avatar user={user} />
        <span className="max-w-[4.5rem] truncate xl:max-w-[8rem]">{first}</span>
        <ChevronDown className="size-3.5 text-ink/70 transition-transform duration-300 group-data-[state=open]:rotate-180" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={10} className="w-64 rounded-[20px] border-0 bg-raised p-2 shadow-lift data-[state=open]:duration-200">
        <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2 font-normal">
          <Avatar user={user} size="size-9" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{user.name || "Signed in"}</span>
            <span className="block truncate text-xs text-ink/70">{user.email}</span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-border" />
        <DropdownMenuItem asChild className="rounded-lg px-2 py-2 focus:bg-ink/[0.05]">
          <Link to="/archive">
            <Bookmark /> Your archive
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-lg px-2 py-2 focus:bg-ink/[0.05]" onSelect={onContact}>
          <Mail /> Contact us
        </DropdownMenuItem>
        <DropdownMenuItem
          className="rounded-lg px-2 py-2 focus:bg-ink/[0.05]"
          onSelect={(e) => {
            e.preventDefault();
            toggle();
          }}
        >
          <ThemeIcon theme={theme} /> {theme === "dark" ? "Day board" : "Night board"}
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-border" />
        <DropdownMenuItem className="rounded-lg px-2 py-2 text-destructive focus:bg-destructive/10 focus:text-destructive" onSelect={onLogout}>
          <LogOut /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileMenu({
  user,
  onNavigate,
  onSignIn,
  onContact,
  onLogout,
}: {
  user?: CurrentUser;
  onNavigate: () => void;
  onSignIn: () => void;
  onContact: () => void;
  onLogout: () => void;
}) {
  const item = {
    hidden: { opacity: 0, y: 16 },
    show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.08 + i * 0.035, duration: 0.4, ease: ease.drift } }),
  };
  // The sheet mounts only while open, so the brand list loads when the menu is first opened.
  const { data, isError } = useQuery(brandDirectoryQuery);
  const top = data ? byHype(data.brands).slice(0, 8) : [];
  const lanes = useLanes(true);
  let i = 0;
  return (
    <SheetContent side="right" aria-describedby={undefined} className="fibre flex h-dvh w-full flex-col overflow-y-auto overscroll-contain border-l border-border bg-raised p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] ease-[cubic-bezier(0.32,0.72,0,1)] data-[state=closed]:duration-200 data-[state=open]:duration-300 sm:max-w-md">
      <SheetTitle className="sr-only">Menu</SheetTitle>
      <div className="flex h-16 items-center px-6 eyebrow text-ink/70">Menu</div>
      <AnimatePresence>
        <nav aria-label="Mobile" className="flex flex-1 flex-col px-6 pb-8">
          <p className="mt-2 eyebrow text-clay-ink">Lanes</p>
          <ul className="mt-2 grid grid-cols-2 gap-x-4">
            {lanes.map((lane) => (
              <m.li key={lane.id} custom={i++} variants={item} initial="hidden" animate="show">
                <Link
                  to="/aesthetic/$id"
                  params={{ id: lane.id }}
                  onClick={onNavigate}
                  className="flex min-h-14 min-w-0 flex-col justify-center border-b border-border py-2 active:text-clay"
                >
                  <span className="font-display text-xl font-bold leading-tight [overflow-wrap:anywhere]">{lane.name}</span>
                  {lane.summary && <span className="text-[12px] tabular-nums text-ink/60">{brandsLabel(lane.summary.brands)}</span>}
                </Link>
              </m.li>
            ))}
          </ul>

          <WeeklyPickLink onNavigate={onNavigate} />
          <p className="mt-9 eyebrow text-clay-ink">Brands with the highest hype</p>
          <ol className="mt-2">
            {top.length > 0
              ? top.map((b, idx) => (
                  <m.li key={b.brand} custom={i++} variants={item} initial="hidden" animate="show">
                    <Link
                      to="/brand/$name"
                      params={{ name: b.brand }}
                      onClick={onNavigate}
                      className="grid min-h-14 min-w-0 grid-cols-[1.5rem_minmax(0,1fr)_auto] items-baseline gap-3 border-b border-border py-3 active:text-clay"
                    >
                      <span className="text-[13px] font-semibold tabular-nums text-clay-ink">{idx + 1}</span>
                      <span className="min-w-0 truncate font-display text-[1.7rem] font-bold leading-tight tracking-[-0.02em]">{b.brand}<WeeklyPickLabel brand={b.brand} /></span>
                      <span className="text-[13px] tabular-nums text-ink/60">{piecesLabel(b.pieces)}</span>
                    </Link>
                  </m.li>
                ))
              : !isError && Array.from({ length: 8 }, (_, idx) => (
                  <li key={idx} aria-hidden className="flex min-h-14 items-center border-b border-border">
                    <span className="h-6 w-2/3 animate-pulse rounded-md bg-ink/[0.06]" />
                  </li>
                ))}
          </ol>
          <m.div custom={i++} variants={item} initial="hidden" animate="show" className="mt-5 grid grid-cols-2 gap-2">
            <Link to="/brands" onClick={onNavigate} className={`${ctaClass("primary", "lg")} w-full`}>
              All brands
            </Link>
            <Link to="/brands" search={{ order: "hype" }} onClick={onNavigate} className={`${ctaClass("outline", "lg")} w-full`}>
              By hype
            </Link>
          </m.div>

          <ul className="mt-8 space-y-1">
            {[
              { to: "/" as const, hash: "edit", label: "The winter edit" },
              { to: "/" as const, hash: "heat", label: "Whose hype is rising" },
              { to: "/" as const, hash: "engine", label: "How the engine works" },
              { to: "/about" as const, label: "About TrendXee" },
              { to: "/journal" as const, label: "The Journal" },
              { to: "/archive" as const, label: "Your archive" },
              { to: "/contact" as const, label: "Send feedback" },
            ].map((l) => (
              <m.li key={l.label} custom={i++} variants={item} initial="hidden" animate="show">
                <Link to={l.to} hash={l.hash} onClick={onNavigate} className="flex min-h-11 items-center py-2 text-lg font-semibold text-ink/80 active:text-clay">
                  {l.label}
                </Link>
              </m.li>
            ))}
            <m.li custom={i++} variants={item} initial="hidden" animate="show">
              <InstagramLink onClick={onNavigate} className="py-2 text-lg font-semibold text-ink/80 active:text-clay" />
            </m.li>
          </ul>

          <m.div custom={i++} variants={item} initial="hidden" animate="show" className="mt-auto pt-10">
            {user ? (
              <div className="rounded-[20px] bg-cream/70 p-4 ring-1 ring-border">
                <div className="flex items-center gap-3">
                  <Avatar user={user} size="size-10" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{user.name || "Signed in"}</p>
                    <p className="truncate text-sm text-ink/70">{user.email}</p>
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={onContact} className={`${ctaClass("outline", "sm")} flex-1`}>
                    Contact
                  </button>
                  <button type="button" onClick={onLogout} className={`${ctaClass("outline", "sm")} flex-1 text-destructive`}>
                    Log out
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={onSignIn} className={`${ctaClass("primary", "lg")} w-full`}>
                Sign in to save trends
              </button>
            )}
          </m.div>
        </nav>
      </AnimatePresence>
    </SheetContent>
  );
}
