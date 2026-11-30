import {
  Award, BarChart3, BookOpen, CalendarDays, Contact, HelpCircle, Info, LogOut,
  MessageSquare, Search, Settings2, Share2, Shield, Star, Trophy, Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { userStore } from "@/data/store";
import { accountStore } from "@/data/store";
import { navigate } from "@/router";

function Tile({ icon, label, onClick, badge }: { icon: ReactNode; label: string; onClick: () => void; badge?: string }) {
  return <button className="more-tile" onClick={onClick}><span className="more-icon">{icon}</span><span>{label}</span>{badge && <span className="badge badge-lime">{badge}</span>}</button>;
}

export function MorePage() {
  const user = userStore.get();
  return (
    <div className="more-page">
      <div className="page-head"><div><div className="eyebrow">Everything else</div><h1 className="page-title">More</h1><p className="page-sub">Profile, performance, community and account controls in one place.</p></div></div>

      <section className="more-card">
        <div className="more-profile">
          <div className="avatar" style={{ width: 62, height: 62, fontSize: 26 }}>{user?.name?.slice(0, 1) ?? "R"}</div>
          <div className="row-main"><div className="row-title">{user?.name ?? "Not signed in"}</div><div className="hint num">{user?.phone ?? user?.email ?? "—"}</div></div>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate("/profile/edit")}>Edit</button>
        </div>
        <div className="more-meta"><span className="badge badge-lime">RUNOVA</span><span className="hint">{user?.roles.join(", ") ?? "Player"}</span><button className="btn btn-ghost btn-sm" onClick={() => navigate("/settings")}>Settings</button></div>
      </section>

      <div className="more-grid">
        <Tile icon={<Users size={18} />} label="Your Cricket Profile" onClick={() => navigate("/profile")} />
        <Tile icon={<BarChart3 size={18} />} label="Your Performance" onClick={() => navigate("/analytics")} />
        <Tile icon={<Search size={18} />} label="Looking" onClick={() => navigate("/community")} />
        <Tile icon={<MessageSquare size={18} />} label="Community" onClick={() => navigate("/community")} />
        <Tile icon={<Trophy size={18} />} label="Leaderboards" onClick={() => navigate("/analytics")} />
        <Tile icon={<CalendarDays size={18} />} label="Associations" onClick={() => navigate("/teams")} />
        <Tile icon={<Shield size={18} />} label="Clubs" onClick={() => navigate("/teams")} />
        <Tile icon={<Award size={18} />} label="RUNOVA Awards" onClick={() => navigate("/profile")} />
        <Tile icon={<Star size={18} />} label="Toss" onClick={() => navigate("/create-match")} />
        <Tile icon={<BookOpen size={18} />} label="Help / FAQs" onClick={() => navigate("/settings")} />
        <Tile icon={<Contact size={18} />} label="Contact Us" onClick={() => navigate("/settings")} />
        <Tile icon={<Info size={18} />} label="About RUNOVA" onClick={() => navigate("/")} />
      </div>

      <h3 className="card-title" style={{ margin: "26px 0 10px" }}>Other</h3>
      <div className="more-list">
        <Tile icon={<Share2 size={17} />} label="Share the app" onClick={() => { void navigator.clipboard?.writeText(window.location.href); }} />
        <Tile icon={<Star size={17} />} label="Rate Us" onClick={() => navigate("/")} />
        <Tile icon={<Info size={17} />} label="What's New" onClick={() => navigate("/")} />
        <Tile icon={<BookOpen size={17} />} label="Blog" onClick={() => navigate("/ecosystem")} />
        <Tile icon={<Shield size={17} />} label="Privacy Policy" onClick={() => navigate("/settings")} />
        <Tile icon={<BookOpen size={17} />} label="Terms of Service" onClick={() => navigate("/settings")} />
      </div>

      <h3 className="card-title" style={{ margin: "26px 0 10px" }}>Account settings</h3>
      <div className="more-list">
        <Tile icon={<Settings2 size={17} />} label="Appearance & privacy" onClick={() => navigate("/settings")} />
        <Tile icon={<HelpCircle size={17} />} label="Notification settings" onClick={() => navigate("/settings")} />
        <Tile icon={<LogOut size={17} />} label="Logout" onClick={() => { void accountStore.logout().then(() => navigate("/")); }} />
      </div>
      <p className="hint" style={{ textAlign: "center", marginTop: 20 }}>RUNOVA · Every ball. Counted right.</p>
    </div>
  );
}
