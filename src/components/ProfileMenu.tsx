import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Copy, MoreVertical, QrCode, Share2, UserRound, X } from "lucide-react";
import type { Player } from "@/types";
import { navigate } from "@/router";

export function ProfileMenu({ player }: { player: Player }) {
  const [open, setOpen] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const link = `${window.location.origin}${window.location.pathname}#/p/player/${player.id}`;
  return (
    <div className="menu-wrap" ref={ref}>
      <button className="icon-btn kebab" title="Profile options" onClick={() => setOpen((v) => !v)}><MoreVertical size={16} /></button>
      {open && <div className="menu-popover">
        <button onClick={() => { setOpen(false); navigate(`/players/${player.id}`); }}><UserRound size={13} /> View profile</button>
        <button onClick={() => { void navigator.clipboard?.writeText(player.signUpNo); setCopied(true); }}><Copy size={13} /> {copied ? "ID copied" : "Copy RNV ID"}</button>
        <button onClick={() => { void navigator.clipboard?.writeText(link); setCopied(true); }}><Share2 size={13} /> Copy profile link</button>
        <button onClick={() => { void QRCode.toDataURL(link, { width: 160 }).then(setQr); }}><QrCode size={13} /> Show QR</button>
        {qr && <div className="menu-qr"><img src={qr} alt="Profile QR" /><button className="btn btn-ghost btn-sm" onClick={() => setQr(null)}><X size={12} /> Close</button></div>}
      </div>}
    </div>
  );
}
