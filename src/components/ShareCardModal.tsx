import { useEffect, useState } from "react";
import { Download, MessageCircle, X } from "lucide-react";
import { shareImage, whatsappShareUrl } from "@/lib/shareCards";

interface Props {
  title: string;
  dataUrls: { label: string; dataUrl: string }[];
  shareText: string;
  onClose: () => void;
}

export function ShareCardModal({ title, dataUrls, shareText, onClose }: Props) {
  const [index, setIndex] = useState(0);
  const [message, setMessage] = useState("");
  const current = dataUrls[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="card-head">
          <h3 className="card-title">{title}</h3>
          <button className="icon-btn" style={{ borderColor: "var(--border)", color: "var(--text-muted)", background: "transparent" }} onClick={onClose}><X size={16} /></button>
        </div>
        <div className="share-tabs">{dataUrls.map((item, i) => <button key={item.label} className={i === index ? "active" : ""} onClick={() => setIndex(i)}>{item.label}</button>)}</div>
        {current ? (
          <>
            <img className="share-preview" src={current.dataUrl} alt={`${current.label} share card`} />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
              <button className="btn btn-primary" onClick={() => { void shareImage(current.dataUrl, shareText).then((r) => setMessage(r === "shared" ? "Shared successfully." : "Card downloaded — attach it in WhatsApp or Instagram.")); }}>Share / download</button>
              <a className="btn btn-ghost" href={whatsappShareUrl(shareText)} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp</a>
              <button className="btn btn-ghost" onClick={() => { const a = document.createElement("a"); a.href = current.dataUrl; a.download = `runova-${current.label.toLowerCase().replace(/\s+/g, "-")}.png`; a.click(); }}><Download size={15} /> Save PNG</button>
            </div>
            <p className="hint" style={{ marginTop: 8 }}>Instagram: use *Save PNG*, then attach the image to a story or post.</p>
          </>
        ) : <p className="hint">No shareable cards available for this record yet.</p>}
        {message && <p className="hint" style={{ color: "#16a34a", fontWeight: 700, marginTop: 8 }}>{message}</p>}
      </div>
    </div>
  );
}
