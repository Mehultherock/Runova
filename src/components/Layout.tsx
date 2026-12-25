import { Cloud, CloudOff, Home, MoreHorizontal, RefreshCw, Search, ShoppingBag, Zap } from "lucide-react";
import { useMergeNotice, useSyncStatus } from "@/lib/sync";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { MoreVertical, LogOut, Settings2, UserRound } from "lucide-react";
import { navigate } from "@/router";
import { userStore, useRunovaData } from "@/data/store";
import { signOutFirebase } from "@/lib/firebase";
import { accountStore, store } from "@/data/store";

const links = [
  { label: "Home", path: "/" },
  { label: "Players", path: "/players" },
  { label: "Teams", path: "/teams" },
  { label: "Create match", path: "/create-match" },
  { label: "Fixtures", path: "/fixtures" },
  { label: "Tournaments", path: "/tournaments" },
  { label: "Analytics", path: "/analytics" },
  { label: "Community", path: "/community" },
  { label: "More", path: "/more" },
  { label: "My profile", path: "/profile" },
  { label: "Account", path: "/auth" },
  { label: "Settings", path: "/settings" },
];

interface Props {
  path: string;
  children: ReactNode;
}

function AccountMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const user = userStore.get();
  const { players } = useRunovaData();
  const me = players.find((p) => p.signUpNo === user?.signUpNo);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  return (
    <div className="menu-wrap" ref={ref}>
      <button className="icon-btn kebab" title="Account menu" onClick={() => setOpen((v) => !v)}><MoreVertical size={16} /></button>
      {open && <div className="menu-popover">
        <button onClick={() => { setOpen(false); navigate(me ? `/players/${me.id}` : "/players"); }}><UserRound size={13} /> View my profile</button>
        <button onClick={() => { setOpen(false); navigate("/auth"); }}><UserRound size={13} /> Account</button>
        <button onClick={() => { setOpen(false); navigate("/settings"); }}><Settings2 size={13} /> Settings</button>
        {user && <button onClick={() => { setOpen(false); void accountStore.logout().then(() => { void signOutFirebase(); navigate("/"); }); }}><LogOut size={13} /> Sign out</button>}
      </div>}
    </div>
  );
}

export function Layout({ path, children }: Props) {
  const sync = useSyncStatus();
  const mergedNotice = useMergeNotice();
  return (
    <div className="shell">
      <header className="topbar">
        <button
          className="brand"
          style={{ background: "none", border: 0, color: "inherit", cursor: "pointer" }}
          onClick={() => navigate("/")}
        >
          <span className="brand-mark">R</span>
          <span>
            <span className="brand-name">RUNOVA</span>
            <span className="brand-tag">Every ball. Counted right.</span>
          </span>
        </button>

        <nav className="topnav">
          {links.map((link) => (
            <a
              key={link.path}
              href={`#${link.path}`}
              className={path === link.path || (link.path !== "/" && path.startsWith(link.path)) ? "active" : ""}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="topbar-spacer" />
        <button className={`sync-chip ${sync}`} title="Tap to sync now — works offline, retries when connected"
          onClick={() => { void store.pushNow().then((ok) => { if (ok) return store.pullNow(); return false; }); }}>
          {sync === "synced" ? <><Cloud size={13} /> Synced</> : sync === "syncing" ? <><RefreshCw size={13} /> Syncing…</> : <><CloudOff size={13} /> Offline Mode</>}
        </button>
        <AccountMenu />
        <button className="btn btn-primary top-create" onClick={() => navigate("/create-match")}>
          <Zap size={15} /> Create match
        </button>
      </header>

      <nav className="bottomnav" aria-label="Mobile navigation">
        {[
          { label: "Home", path: "/", icon: Home },
          { label: "Cricket", path: "/fixtures", icon: Zap },
          { label: "Store", path: "/ecosystem", icon: ShoppingBag },
          { label: "More", path: "/more", icon: MoreHorizontal },
          { label: "Search", path: "/players", icon: Search },
        ].map(({ label, path: target, icon: Icon }) => (
          <a key={label} href={`#${target}`} className={`bottom-item${path === target ? " active" : ""}`}>
            <span className="bottom-icon"><Icon size={18} /></span>
            <span>{label}</span>
          </a>
        ))}
      </nav>

      <main className="main" tabIndex={-1}>
        {mergedNotice && <div className="guest-banner" style={{ width: "min(1180px, 100% - 40px)" }}>Some offline changes were merged automatically</div>}
        {!userStore.get() && !/^\/matches\/[^/]+\/score$/.test(path) && <div className="guest-banner"><span>Scoring as guest — matches stay on this device until you sign in.</span><button className="btn btn-ghost btn-sm" onClick={() => navigate("/auth")}>Sign in to save to profile</button></div>}
        {path === "/" ? <div className="home-bleed">{children}</div> : <div className="container">{children}</div>}
      </main>

      <footer className="footer">
        <div className="container" style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <span>
            <b>RUNOVA</b> — Every ball. Counted right.
          </span>
          <span>All statistics on this device are computed from records you enter. No fabricated data.</span>
        </div>
      </footer>
    </div>
  );
}
