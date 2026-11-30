import { useEffect, useState } from "react";
import { accountStore } from "@/data/store";
import type { Account } from "@/types";

/** Automatically resolves a phone / RNV code to a registered account from the database. */
export function useAccountLookup(code: string) {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const query = code.trim();
    if (!query) { setAccount(null); setLoading(false); return; }
    let alive = true;
    setLoading(true);
    void accountStore.lookup(query).then((found) => {
      if (alive) { setAccount(found); setLoading(false); }
    }).catch(() => { if (alive) { setAccount(null); setLoading(false); } });
    return () => { alive = false; };
  }, [code]);

  return { account, loading, name: account?.name ?? null };
}
