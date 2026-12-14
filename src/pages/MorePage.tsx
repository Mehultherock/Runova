import { useState, type ReactNode } from "react";
import {
  Award, Bell, BookOpen, CalendarDays, Contact, Copy, HelpCircle, Info,
  LogOut, MessageSquare, Plus, QrCode, Settings2,
  Share2, Shield, Star, Trash2, Trophy, Users, Zap, BarChart3,
} from "lucide-react";
import { accountStore, userStore, useRunovaData } from "@/data/store";
import { usePosts } from "@/data/posts";
import { signOutFirebase } from "@/lib/firebase";
import { navigate } from "@/router";

function Tile({ icon, label, onClick, badge, flat }: { icon: ReactNode; label: string; onClick: () => void; badge?: string; flat?: boolean }) {
  return (
    <button className={`more-tile${flat ? " flat" : ""}`} onClick={onClick}>
      <span className="more-icon">{icon}</span>
      <span className="more-tile-label">{label}</span>
      {badge && <span className="more-new">{badge}</span>}
    </button>
  );
}

export function MorePage() {
  const user = userStore.get();
  const account = accountStore.current();
  const { players } = useRunovaData();
  const { follows } = usePosts();
  const [copied, setCopied] = useState("");
  const me = players.find((p) => p.signUpNo === user?.signUpNo);
  const followers = follows.filter((f) => f.targetType === "user" && f.targetId === me?.id).length;
  const avatar = me?.photoDataUrl ?? me?.coverDataUrl;

  const copy = (text: string, message: string, url?: string) => {
    void navigator.clipboard?.writeText(url ?? text);
    setCopied(message);
    window.setTimeout(() => setCopied(""), 1800);
  };
  const logout = () => { void accountStore.logout().then(() => { void signOutFirebase(); navigate("/"); }); };

  return (
    <div className="more-page">
      <header className="more-header">
        <h1>More</h1>
        <div className="more-header-actions">
          <button className="more-round" title="Community" onClick={() => navigate("/community")}><MessageSquare size={18} /></button>
          <button className="more-round" title="Settings" onClick={() => navigate("/settings")}><Bell size={18} /></button>
          <button className="more-round accent" title="Create match" onClick={() => navigate("/create-match")}><Plus size={20} /></button>
        </div>
      </header>

      <section className="more-card">
        <div className="more-profile">
          {avatar ? <img className="more-avatar-img" src={avatar} alt="" /> : <div className="more-avatar">{user?.name?.slice(0, 1) ?? "R"}</div>}
          <div className="row-main">
            <div className="more-name">{user?.name ?? "Not signed in"}</div>
            <div className="more-sub num">{user?.phone || user?.email || "—"}</div>
            <div className="more-followers"><Users size={13} /> <span className="num">{followers}</span> Followers</div>
          </div>
          <button className="more-round" title="Your QR / passport" onClick={() => navigate("/profile")}><QrCode size={17} /></button>
          <button className="more-round" title="Edit profile" onClick={() => navigate("/profile/edit")}><Settings2 size={17} /></button>
        </div>
        <div className="more-membership">
          <div>
            <span className="badge badge-lime">RUNOVA</span>
            <span className="more-role">{user?.roles.join(", ") || "Player"}</span>
            <div className="more-sub num">{account?.createdAt ? `Member since ${new Date(account.createdAt).toLocaleDateString()}` : "Local account"}</div>
            <div className="more-sub">Core scoring, live link, scorecard, basic stats and gully modes are free — no ads.</div>
          </div>
          <button className="btn btn-sm more-privileges" onClick={() => navigate("/settings")}>Privileges</button>
        </div>
      </section>

      <div className="more-grid">
        <Tile icon={<Users size={19} />} label="Your Cricket Profile" onClick={() => navigate("/profile")} />
        <Tile icon={<BarChart3 size={19} />} label="Your Performance" onClick={() => navigate("/analytics")} />
        <Tile icon={<MessageSquare size={19} />} label="Community" onClick={() => navigate("/community")} />
        <Tile icon={<Trophy size={19} />} label="Leaderboards" onClick={() => navigate("/analytics")} />
        <Tile icon={<CalendarDays size={19} />} label="Associations" onClick={() => navigate("/teams")} />
        <Tile icon={<Shield size={19} />} label="Clubs" onClick={() => navigate("/teams")} />
        <Tile icon={<Award size={19} />} label="RUNOVA Awards" onClick={() => navigate("/awards")} />
        <Tile icon={<Star size={19} />} label="Toss" onClick={() => navigate("/toss")} />
      </div>

      <div className="more-groups">
        <section className="more-group">
          <h2 className="more-section-title">Support</h2>
          <div className="more-list">
            <Tile flat icon={<Contact size={18} />} label="Contact Us" onClick={() => navigate("/settings")} />
            <Tile flat icon={<HelpCircle size={18} />} label="Help/FAQs" onClick={() => navigate("/settings")} />
          </div>
        </section>

        <section className="more-group">
          <h2 className="more-section-title">Other</h2>
          <div className="more-list">
            <Tile flat icon={<Share2 size={18} />} label="Share the app" onClick={() => copy(window.location.href, "Link copied", window.location.href)} />
            <Tile flat icon={<Star size={18} />} label="Rate Us" onClick={() => window.open("https://github.com/Mehultherock/Runova", "_blank", "noopener")} />
            <Tile flat icon={<Zap size={18} />} label="What's New" onClick={() => navigate("/fixtures")} />
            <Tile flat icon={<Info size={18} />} label="About Us" onClick={() => navigate("/")} />
            <Tile flat icon={<BookOpen size={18} />} label="Blog" onClick={() => navigate("/ecosystem")} />
            <Tile flat icon={<Shield size={18} />} label="Privacy Policy" onClick={() => navigate("/settings")} />
            <Tile flat icon={<BookOpen size={18} />} label="Terms of Service" onClick={() => navigate("/settings")} />
            <Tile flat icon={<BookOpen size={18} />} label="Paid Services Terms" onClick={() => navigate("/settings")} />
          </div>
        </section>

        <section className="more-group">
          <h2 className="more-section-title">Account Settings</h2>
          <div className="more-list">
            <Tile flat icon={<Settings2 size={18} />} label="Appearance" badge="New" onClick={() => navigate("/settings")} />
            <Tile flat icon={<Bell size={18} />} label="Notification Settings" onClick={() => navigate("/settings")} />
            <Tile flat icon={<Copy size={18} />} label="App Code" onClick={() => copy(user?.signUpNo ?? "", "Code copied", user?.signUpNo)} />
            <Tile flat icon={<Trash2 size={18} />} label="Delete Account" onClick={() => navigate("/settings")} />
            <Tile flat icon={<LogOut size={18} />} label="Logout" onClick={logout} />
          </div>
        </section>
      </div>

      <div className="more-footer">
        <div className="more-footer-mark">R</div>
        <div>RUNOVA</div>
        <div className="more-sub">Version 0.1.0 · Every ball. Counted right.</div>
      </div>

      {copied && <div className="more-toast">{copied}</div>}
    </div>
  );
}
