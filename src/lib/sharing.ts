/** Share a link with Web Share, falling back to clipboard and finally a prompt. */
export async function shareLink(payload: { title: string; text: string; url: string }): Promise<string> {
  const nav = navigator as Navigator & {
    share?: (data: ShareData) => Promise<void>;
    canShare?: (data: ShareData) => boolean;
  };
  if (nav.share && (!nav.canShare || nav.canShare(payload))) {
    try { await nav.share(payload); return "Shared"; }
    catch (error) {
      if ((error as Error)?.name === "AbortError") return "Share cancelled";
      // Fall through to clipboard when Web Share is present but unsupported here.
    }
  }
  try {
    await navigator.clipboard.writeText(payload.url);
    return "Link copied";
  } catch {
    window.prompt("Copy this link", payload.url);
    return "Link ready to copy";
  }
}

/** Copy arbitrary text with the same visible feedback. */
export async function copyText(text: string): Promise<string> {
  try { await navigator.clipboard.writeText(text); return "Copied"; }
  catch { window.prompt("Copy this text", text); return "Ready to copy"; }
}

/** Download a generated image card as a PNG. */
export function downloadCard(dataUrl: string, filename: string): string {
  try {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return "Saved scorecard";
  } catch { return "Could not save — try Share cards"; }
}
