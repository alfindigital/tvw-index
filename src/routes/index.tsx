import { createFileRoute, useRouter, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TrendingUp, Layers, Crown, AlertTriangle, RefreshCw, Keyboard } from "lucide-react";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { trackActivation } from "@/lib/analytics";
import { AppHeader } from "@/components/AppHeader";
import { StatCard } from "@/components/StatCard";
import { StockRow } from "@/components/StockRow";
import { StockListSkeleton } from "@/components/StockRowSkeleton";
import { VirtualStockList } from "@/components/VirtualStockList";
import { FloatingFormula } from "@/components/FloatingFormula";
import { SettingsMenu } from "@/components/SettingsMenu";
import { TemplatesMenu } from "@/components/TemplatesMenu";
import { QuickAddBar } from "@/components/QuickAddBar";
import { ShortcutsDialog } from "@/components/ShortcutsDialog";
import { WeightControls } from "@/components/WeightControls";
import { EmptyWatchlist } from "@/components/EmptyWatchlist";
import { Button } from "@/components/ui/button";
import { HEADER_ICON_BUTTON_CLASS, HEADER_ICON_CLASS } from "@/components/header-actions";
import { DynamicFooter } from "@/components/DynamicFooter";
import { TelegramInvite } from "@/components/TelegramInvite";

import { useShortcuts } from "@/hooks/use-shortcuts";
import { useIsMobile } from "@/hooks/use-mobile";
import { WATCHLIST_NO_TICKER_TOAST } from "@/lib/copy";
import {
  loadBasket,
  saveBasket,
  newStock,
  loadSettings,
  saveSettings,
  type Stock,
  type AppSettings,
  type SortKey,
  putQuoteCache,
  loadResetHistory,
  saveResetHistory,
  clearResetHistory,
  type ResetUndoSnapshot,
  type ResetRedoSnapshot,
} from "@/lib/storage";
import { IDX_SHARES } from "@/data/idx-shares";
import { PRESETS } from "@/data/presets";
import { formatIDR, formatPct } from "@/lib/format";
import { enrichStocks, buildFormula, buildPineScript, type WeightMode } from "@/lib/weight";
import { getQuotes } from "@/lib/quotes.functions";
import { validateTicker } from "@/lib/ticker";
import { parseWatchlistParam, buildShareUrl } from "@/lib/share";
import { SITE_URL, SITE_NAME, SITE_DESC, OG_IMAGE } from "@/lib/site";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { list?: string } => ({
    list: typeof search.list === "string" ? search.list : undefined,
  }),
  head: () => ({
    meta: [
      { title: "StackCap — Bikin index kustom IDX untuk TradingView" },
      {
        name: "description",
        content:
          "Bikin watchlist IDX yang ditimbang market cap. 940+ emiten, harga auto dari Yahoo Finance, formula TradingView siap paste dalam 10 detik.",
      },
      { property: "og:title", content: "StackCap — Custom IDX Index for TradingView" },
      {
        property: "og:description",
        content:
          "Klik starter pack atau ketik ticker → dapat market cap, bobot, dan formula TradingView instan. Tool indie untuk investor IDX.",
      },
      // Self-referencing: ?list=... share links must not create duplicates.
      { property: "og:url", content: `${SITE_URL}/` },
      { property: "og:type", content: "website" },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: `${SITE_NAME} — IDX stock index weight calculator` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "StackCap — Custom IDX Index for TradingView" },
      {
        name: "twitter:description",
        content:
          "Klik starter pack atau ketik ticker → dapat market cap, bobot, dan formula TradingView instan.",
      },
      { name: "twitter:image", content: OG_IMAGE },
    ],

    links: [{ rel: "canonical", href: `${SITE_URL}/` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: SITE_NAME,
          url: `${SITE_URL}/`,
          inLanguage: "id-ID",
          description: SITE_DESC,
          publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "HowTo",
          name: "Cara membuat index kustom IDX untuk TradingView",
          inLanguage: "id-ID",
          totalTime: "PT1M",
          step: [
            {
              "@type": "HowToStep",
              position: 1,
              name: "Tambahkan ticker",
              text: "Ketik kode emiten IDX (misal BBCA) di kolom Quick Add, atau pilih salah satu starter pack.",
              url: `${SITE_URL}/`,
            },
            {
              "@type": "HowToStep",
              position: 2,
              name: "Pilih metode bobot",
              text: "Pilih Market cap atau Free Float untuk menentukan bobot tiap saham dalam index.",
              url: `${SITE_URL}/`,
            },
            {
              "@type": "HowToStep",
              position: 3,
              name: "Salin rumus TradingView",
              text: "Salin formula yang dihasilkan dan tempel sebagai simbol di TradingView untuk melihat chart index kustom Anda.",
              url: `${SITE_URL}/`,
            },
          ],
        }),
      },
    ],
  }),
  component: IndexPage,
  errorComponent: IndexErrorBoundary,
});

function IndexErrorBoundary({ error, reset }: { error: unknown; reset: () => void }) {
  const errMsg = error instanceof Error ? error.message : String(error ?? "");
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
          <AlertTriangle className="h-8 w-8 text-destructive" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Failed to load page</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          An error occurred while loading the watchlist. Try reloading the page.
        </p>
        {import.meta.env.DEV && errMsg && (
          <pre className="mt-4 max-h-40 overflow-auto rounded-md bg-muted p-3 text-left font-mono text-xs text-destructive">
            {errMsg}
          </pre>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <RefreshCw className="h-4 w-4" />
            Try again
          </button>
          <button
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Reload
          </button>
        </div>
      </div>
    </div>
  );
}

type Quote = {
  symbol: string;
  price: number | null;
  previousClose: number | null;
  currency: string | null;
  error?: string;
};

// After this many ms without a successful refresh, we treat a row's price as
// "stale" in the UI (small gray badge). Chosen to match the trader mental model
// of "refresh at least every 5 minutes if you care about live prices".
const STALE_AFTER_MS = 5 * 60 * 1000;

function humanError(err: string | undefined): string {
  if (!err) return "Failed to fetch price";
  const e = err.toLowerCase();
  if (e.includes("404") || e.includes("not found")) return "Ticker not found";
  if (e.includes("no price")) return "No price data";
  if (e.includes("timeout") || e.includes("network") || e.includes("fetch"))
    return "Connection failed";
  return "Failed to fetch price";
}

function stockSummary(stocks: Stock[]): string {
  const count = stocks.length;
  return `${count} ${count === 1 ? "stock" : "stocks"}`;
}

function IndexPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [lastRefresh, setLastRefresh] = useState<number | null>(null);
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());
  const [fetchedAt, setFetchedAt] = useState<Record<string, number>>({});
  const [dailyChanges, setDailyChanges] = useState<Record<string, number>>({});
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [hydrated, setHydrated] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [saveDialogTrigger, setSaveDialogTrigger] = useState(0);
  const [templatesRefreshTrigger, setTemplatesRefreshTrigger] = useState(0);
  const [flashIds, setFlashIds] = useState<Set<string>>(() => new Set());
  const [flashKind, setFlashKind] = useState<"restored" | "removed" | null>(null);
  const [settings, setSettings] = useState<AppSettings>(() => ({
    weightMode: "mcap",
    sort: "manual",
    prefix: "IDX:",
  }));

  const didInitialFetch = useRef(false);
  const didConsumeList = useRef(false);
  const quickAddRef = useRef<HTMLInputElement>(null);
  const formulaRef = useRef<string>("");
  const stocksRef = useRef<Stock[]>([]);
  const resetSnapshotRef = useRef<ResetUndoSnapshot | null>(null);
  const resetToastIdRef = useRef<string | number | null>(null);
  const redoResetRef = useRef<ResetRedoSnapshot | null>(null);
  const undoToastIdRef = useRef<string | number | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistResetHistory = useCallback(() => {
    const undo = resetSnapshotRef.current;
    const redo = redoResetRef.current;
    if (!undo && !redo) {
      clearResetHistory();
      return;
    }
    saveResetHistory({ undo, redo });
  }, []);
  const getQuotesServer = useServerFn(getQuotes);
  // Stable per-row handler cache so memoized StockRow doesn't re-render
  // every time the parent re-renders.
  const rowHandlersRef = useRef(
    new Map<
      string,
      {
        onChange: (patch: Partial<Stock>) => void;
        onCommitTicker: (t: string) => void;
        onRemove: () => void;
        onCommitPrice: () => void;
        onEnableAuto: () => void;
      }
    >(),
  );
  const fetchTickerRef = useRef<
    (
      id: string,
      ticker: string,
      opts?: { silent?: boolean },
    ) => Promise<{ ok: boolean; ticker: string; error?: string }>
  >(async () => ({ ok: false, ticker: "" }));

  // Hydrate from localStorage
  useEffect(() => {
    const s = loadBasket();
    setStocks(s.stocks);
    setLastRefresh(s.lastRefresh);
    setSettings(loadSettings());
    setHydrated(true);
  }, []);

  // Keep a ref of the latest stocks for stable callbacks (avoids stale closures).
  useEffect(() => {
    stocksRef.current = stocks;
  }, [stocks]);

  // Persist basket on change
  useEffect(() => {
    if (!hydrated) return;
    saveBasket({ stocks, lastRefresh });
  }, [stocks, lastRefresh, hydrated]);

  // Rehydrate reset undo/redo history from localStorage so a brief refresh
  // doesn't lose the ability to undo/redo the last reset.
  const didRehydrateResetHistory = useRef(false);
  useEffect(() => {
    if (!hydrated || didRehydrateResetHistory.current) return;
    didRehydrateResetHistory.current = true;
    const history = loadResetHistory();
    if (history.undo) {
      resetSnapshotRef.current = history.undo;
      const summary = stockSummary(history.undo.stocks);
      resetToastIdRef.current = toast.info(
        `Undo reset available — ${summary} from before refresh`,
        {
          description: "Undo to restore, or press Ctrl/⌘+Z.",
          duration: 12_000,
          action: {
            label: `Undo reset (${history.undo.count})`,
            onClick: () => undoReset(),
          },
          onDismiss: () => {
            resetToastIdRef.current = null;
          },
          onAutoClose: () => {
            resetToastIdRef.current = null;
          },
        },
      );
    } else if (history.redo) {
      redoResetRef.current = history.redo;
      undoToastIdRef.current = toast.info(
        `Redo reset available — ${history.redo.summary} from before refresh`,
        {
          description: "Redo to clear them again.",
          duration: 12_000,
          action: {
            label: `Redo reset (${history.redo.count})`,
            onClick: () => redoReset(),
          },
          onDismiss: () => {
            undoToastIdRef.current = null;
          },
          onAutoClose: () => {
            undoToastIdRef.current = null;
          },
        },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  // Persist settings on change
  useEffect(() => {
    if (!hydrated) return;
    saveSettings(settings);
  }, [settings, hydrated]);

  const enriched = useMemo(
    () => enrichStocks(stocks, { mode: settings.weightMode }),
    [stocks, settings.weightMode],
  );

  const sortedRows = useMemo(() => {
    const rows = enriched.rows;
    switch (settings.sort) {
      case "weight":
        return [...rows].sort((a, b) => b.weight - a.weight);
      case "mcap":
        return [...rows].sort((a, b) => b.marketCap - a.marketCap);
      case "ticker":
        return [...rows].sort((a, b) => a.ticker.localeCompare(b.ticker));
      default:
        return rows;
    }
  }, [enriched.rows, settings.sort]);

  const formulaRows = useMemo(
    () => sortedRows.map((r) => ({ ticker: r.ticker, weight: r.weight, price: r.price })),
    [sortedRows],
  );
  const formula = useMemo(
    () => buildFormula(formulaRows, settings.prefix),
    [formulaRows, settings.prefix],
  );
  const pineScript = useMemo(
    () => buildPineScript(formulaRows, { prefix: settings.prefix }),
    [formulaRows, settings.prefix],
  );

  // Basket-level daily change: weight × per-name % change, summed. Only names
  // with a known previousClose contribute (weight of the rest is treated as 0),
  // so the number is "conservative" while any row is still loading.
  const totalDailyChange = useMemo(() => {
    let s = 0;
    for (const r of sortedRows) {
      const c = dailyChanges[r.id];
      if (c != null && isFinite(c)) s += r.weight * c;
    }
    return s;
  }, [sortedRows, dailyChanges]);

  // Which rows are "stale" (last fetch older than the threshold) — recomputed
  // whenever the periodic tick or fetch times change.
  const staleIds = useMemo(() => {
    const s = new Set<string>();
    for (const [id, ts] of Object.entries(fetchedAt)) {
      if (nowTick - ts > STALE_AFTER_MS) s.add(id);
    }
    return s;
  }, [fetchedAt, nowTick]);

  useEffect(() => {
    formulaRef.current = formula;
  }, [formula]);

  // Tick every 30s so "stale" badges and relative timestamps stay honest
  // without needing per-second re-renders. Pauses when the tab is hidden.
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (id != null) return;
      id = setInterval(() => setNowTick(Date.now()), 30_000);
    };
    const stop = () => {
      if (id != null) clearInterval(id);
      id = null;
    };
    const onVis = () => {
      if (document.hidden) stop();
      else {
        setNowTick(Date.now());
        start();
      }
    };
    start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const update = useCallback((id: string, patch: Partial<Stock>) => {
    setStocks((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }, []);

  const remove = useCallback((id: string) => {
    const prevStocks = stocksRef.current;
    const idx = prevStocks.findIndex((s) => s.id === id);
    const removed = idx >= 0 ? prevStocks[idx] : null;

    setStocks((prev) => prev.filter((s) => s.id !== id));
    setLoadingIds((prev) => {
      const n = new Set(prev);
      n.delete(id);
      return n;
    });
    setFetchedAt((prev) => {
      if (!(id in prev)) return prev;
      const { [id]: _, ...rest } = prev;
      return rest;
    });
    setDailyChanges((prev) => {
      if (!(id in prev)) return prev;
      const { [id]: _, ...rest } = prev;
      return rest;
    });
    rowHandlersRef.current.delete(id);

    if (removed) {
      toast.success(`${removed.ticker || "Saham"} removed`, {
        action: {
          label: "Undo",
          onClick: () => {
            setStocks((cur) => {
              const copy = cur.slice();
              copy.splice(Math.min(idx, copy.length), 0, removed);
              return copy;
            });
          },
        },
      });
    }
  }, []);

  const enableAuto = useCallback(
    (id: string) => {
      update(id, { manualPrice: false });
      const s = stocksRef.current.find((x) => x.id === id);
      if (s?.ticker) fetchTickerRef.current(id, s.ticker.trim().toUpperCase());
    },
    [update],
  );

  const getRowHandlers = useCallback(
    (id: string) => {
      const cache = rowHandlersRef.current;
      const existing = cache.get(id);
      if (existing) return existing;
      const handlers = {
        onChange: (patch: Partial<Stock>) => update(id, patch),
        onCommitTicker: (t: string) => fetchTickerRef.current(id, t),
        onRemove: () => remove(id),
        onCommitPrice: () => quickAddRef.current?.focus(),
        onEnableAuto: () => enableAuto(id),
      };
      cache.set(id, handlers);
      return handlers;
    },
    [update, remove, enableAuto],
  );

  const triggerFlash = useCallback(
    (ids: string[], kind: "restored" | "removed", durationMs: number) => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (ids.length === 0) {
        setFlashIds(new Set());
        setFlashKind(null);
        return;
      }
      setFlashIds(new Set(ids));
      setFlashKind(kind);
      flashTimerRef.current = setTimeout(() => {
        setFlashIds(new Set());
        setFlashKind(null);
        flashTimerRef.current = null;
      }, durationMs);
    },
    [],
  );

  const redoReset = useCallback(() => {
    const snap = redoResetRef.current;
    if (!snap) return false;
    // Flash the rows red first, then clear on the next tick so the user
    // sees which tickers are about to disappear.
    const idsToFlash = snap.stocks.map((s) => s.id);
    triggerFlash(idsToFlash, "removed", 600);
    const doClear = () => {
      setStocks([]);
      setLastRefresh(null);
      setLoadingIds(new Set());
      setFetchedAt({});
      setDailyChanges({});
    };
    if (idsToFlash.length > 0) {
      setTimeout(doClear, 500);
    } else {
      doClear();
    }
    redoResetRef.current = null;
    persistResetHistory();
    if (undoToastIdRef.current != null) {
      toast.dismiss(undoToastIdRef.current);
      undoToastIdRef.current = null;
    }
    toast.info(`Reset re-applied — cleared ${snap.summary} again`);
    return true;
  }, [triggerFlash, persistResetHistory]);

  const undoReset = useCallback(() => {
    const snap = resetSnapshotRef.current;
    if (!snap) return false;
    // Capture current (post-reset) state so Redo can restore it.
    redoResetRef.current = {
      stocks: snap.stocks,
      count: snap.count,
      summary: stockSummary(snap.stocks),
      at: Date.now(),
    };
    persistResetHistory();
    setStocks(snap.stocks);
    setLastRefresh(snap.lastRefresh);
    setFetchedAt(snap.fetchedAt);
    setDailyChanges(snap.dailyChanges);
    // Flash restored rows green so the user sees exactly what came back.
    triggerFlash(
      snap.stocks.map((s) => s.id),
      "restored",
      1500,
    );
    resetSnapshotRef.current = null;
    persistResetHistory();
    if (resetToastIdRef.current != null) {
      toast.dismiss(resetToastIdRef.current);
      resetToastIdRef.current = null;
    }
    if (undoToastIdRef.current != null) {
      toast.dismiss(undoToastIdRef.current);
    }
    const summary = stockSummary(snap.stocks);
    undoToastIdRef.current = toast.info(`Undo reset — restored ${summary}`, {
      description: "Changed your mind? Redo the reset to clear them again.",
      duration: 10_000,
      action: {
        label: `Redo reset (${snap.count})`,
        onClick: () => redoReset(),
      },
      onDismiss: () => {
        undoToastIdRef.current = null;
      },
      onAutoClose: () => {
        undoToastIdRef.current = null;
      },
    });
    return true;
  }, [redoReset, triggerFlash, persistResetHistory]);

  function resetWatchlist() {
    const prevStocks = stocksRef.current;
    if (prevStocks.length === 0) {
      toast.info("Watchlist already empty");
      return;
    }
    confirmReset();
  }

  function confirmReset() {
    const prevStocks = stocksRef.current;
    if (prevStocks.length === 0) return;
    // Dismiss any prior reset-undo toast so only the latest reset is undoable.
    if (resetToastIdRef.current != null) {
      toast.dismiss(resetToastIdRef.current);
    }
    if (undoToastIdRef.current != null) {
      toast.dismiss(undoToastIdRef.current);
      undoToastIdRef.current = null;
    }
    redoResetRef.current = null;
    resetSnapshotRef.current = {
      stocks: prevStocks,
      lastRefresh,
      fetchedAt,
      dailyChanges,
      count: prevStocks.length,
      at: Date.now(),
    };
    persistResetHistory();
    setStocks([]);
    setLastRefresh(null);
    setLoadingIds(new Set());
    setFetchedAt({});
    setDailyChanges({});

    const count = prevStocks.length;
    const summary = stockSummary(prevStocks);
    resetToastIdRef.current = toast.info(`Watchlist reset — cleared ${summary}`, {
      description: "Undo now to restore them, or press Ctrl/⌘+Z.",
      duration: 10_000,
      action: {
        label: `Undo reset (${count})`,
        onClick: () => undoReset(),
      },
      onDismiss: () => {
        resetToastIdRef.current = null;
      },
      onAutoClose: () => {
        resetToastIdRef.current = null;
      },
    });
  }

  async function fetchTickerForRow(
    id: string,
    ticker: string,
    opts: { silent?: boolean } = {},
  ): Promise<{ ok: boolean; ticker: string; error?: string }> {
    const v = validateTicker(ticker);
    if (!v.ok) {
      update(id, { error: v.error });
      if (!opts.silent) toast.error(`${ticker || "(empty)"}: ${v.error}`);
      return { ok: false, ticker, error: v.error };
    }
    const cleanTicker = v.ticker;
    setLoadingIds((prev) => new Set(prev).add(id));
    try {
      const data: { quotes: Quote[] } = await getQuotesServer({
        data: { tickers: [cleanTicker] },
      });
      const q = data.quotes[0];
      if (!q) {
        const msg = "No response";
        update(id, { error: msg });
        if (!opts.silent) toast.error(`${ticker}: ${msg}`);
        return { ok: false, ticker, error: msg };
      }
      if (q.price != null) {
        const stock = stocksRef.current.find((s) => s.id === id);
        if (stock?.manualPrice) {
          update(id, { error: null });
        } else {
          update(id, { price: Number(q.price), error: null });
        }
        const now = Date.now();
        setLastRefresh(now);
        setFetchedAt((prev) => ({ ...prev, [id]: now }));
        // Persist to the client-side quote cache so a reload can show the
        // last known price instantly, even if the network is slow/offline.
        putQuoteCache(cleanTicker, {
          price: Number(q.price),
          previousClose: q.previousClose ?? null,
          currency: q.currency ?? null,
          asOf: now,
        });
        // Track daily % change vs. previous close, if provider returned it.
        if (q.previousClose != null && q.previousClose > 0) {
          const pct = (Number(q.price) - Number(q.previousClose)) / Number(q.previousClose);
          setDailyChanges((prev) => ({ ...prev, [id]: pct }));
        }
        return { ok: true, ticker };
      }
      const msg = humanError(q.error);
      update(id, { error: msg });
      if (!opts.silent) toast.error(`${ticker}: ${msg}`);
      return { ok: false, ticker, error: msg };
    } catch (err) {
      const msg = humanError(err instanceof Error ? err.message : "fetch");
      update(id, { error: msg });
      if (!opts.silent) toast.error(`${ticker}: ${msg}`);
      return { ok: false, ticker, error: msg };
    } finally {
      setLoadingIds((prev) => {
        const n = new Set(prev);
        n.delete(id);
        return n;
      });
    }
  }
  fetchTickerRef.current = fetchTickerForRow;

  // Add ticker via quick-add: dedupe, create row with shares from DB, fetch.
  function addTicker(rawTicker: string) {
    const result = validateTicker(rawTicker);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    const ticker = result.ticker;
    const existing = stocksRef.current.find((s) => s.ticker.trim().toUpperCase() === ticker);
    if (existing) {
      toast.info(`${ticker} already in watchlist`);
      if (!existing.manualPrice) fetchTickerForRow(existing.id, ticker, { silent: true });
      return;
    }
    const id = crypto.randomUUID();
    const sharesFromDb = IDX_SHARES[ticker];
    if (sharesFromDb == null) {
      toast.warning(`${ticker} not in IDX shares database — fill manually.`);
    }
    const stock: Stock = {
      id,
      ticker,
      shares: sharesFromDb ?? 0,
      price: 0,
      manualShares: false,
      manualPrice: false,
      freeFloat: null,
      error: null,
    };
    setStocks((prev) => [...prev, stock]);
    setTimeout(() => fetchTickerForRow(id, ticker), 0);
  }

  function loadPreset(tickers: string[]) {
    const fresh: Stock[] = tickers.map((t) => ({
      id: crypto.randomUUID(),
      ticker: t,
      shares: IDX_SHARES[t] ?? 0,
      price: 0,
      manualShares: false,
      manualPrice: false,
      freeFloat: null,
      error: null,
    }));
    setStocks(fresh);
    setTimeout(() => {
      fresh.forEach((s) => fetchTickerForRow(s.id, s.ticker, { silent: true }));
    }, 0);
    toast.success(`${fresh.length} stocks loaded`);
  }

  // First-ever visit: seed watchlist with Blue Chip 10 so the landing page
  // shows a real, populated index instead of "IDR 0 · 0 components". Marker
  // is stored in localStorage so it only happens once per browser.
  const FIRST_VISIT_KEY = "lm-visited-v1";
  useEffect(() => {
    if (!hydrated) return;
    if (stocksRef.current.length > 0) return;
    if (search.list) return; // deep-link takes priority
    let seen = false;
    try {
      seen = localStorage.getItem(FIRST_VISIT_KEY) === "1";
    } catch {
      seen = true; // storage blocked → skip auto-seed to stay predictable
    }
    if (seen) return;
    const preset = PRESETS.find((p) => p.id === "bluechip-10") ?? PRESETS[0];
    if (!preset) return;
    const fresh: Stock[] = preset.tickers.map((t) => ({
      id: crypto.randomUUID(),
      ticker: t,
      shares: IDX_SHARES[t] ?? 0,
      price: 0,
      manualShares: false,
      manualPrice: false,
      freeFloat: null,
      error: null,
    }));
    setStocks(fresh);
    try {
      localStorage.setItem(FIRST_VISIT_KEY, "1");
    } catch {
      /* ignore */
    }
    setTimeout(() => {
      fresh.forEach((s) => fetchTickerForRow(s.id, s.ticker, { silent: true }));
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  // Auto-fetch all on first mount
  useEffect(() => {
    if (!hydrated || didInitialFetch.current) return;
    didInitialFetch.current = true;
    const tickersToFetch = stocks
      .filter((s) => s.ticker.trim() && !s.manualPrice)
      .map((s) => ({ id: s.id, ticker: s.ticker.trim().toUpperCase() }));
    if (tickersToFetch.length === 0) return;
    tickersToFetch.forEach(({ id, ticker }) => fetchTickerForRow(id, ticker, { silent: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  // Consume ?list=BBCA,BBRI share/deeplink param: merge-add (non-destructive).
  useEffect(() => {
    if (!hydrated || didConsumeList.current) return;
    const param = search.list;
    if (!param) return;
    didConsumeList.current = true;
    const tickers = parseWatchlistParam(param);
    const have = new Set(stocksRef.current.map((s) => s.ticker.trim().toUpperCase()));
    const additions: Stock[] = [];
    for (const t of tickers) {
      if (have.has(t)) continue;
      have.add(t);
      additions.push({
        id: crypto.randomUUID(),
        ticker: t,
        shares: IDX_SHARES[t] ?? 0,
        price: 0,
        manualShares: false,
        manualPrice: false,
        freeFloat: null,
        error: null,
      });
    }
    if (additions.length > 0) {
      setStocks((prev) => [...prev, ...additions]);
      setTimeout(() => {
        additions.forEach((s) => fetchTickerForRow(s.id, s.ticker, { silent: true }));
      }, 0);
      toast.success(`Added from link: ${additions.length} stocks`);
    } else if (tickers.length > 0) {
      toast.info("All stocks from this link are already in your watchlist");
    }
    navigate({ to: "/", search: {}, replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, search.list]);

  async function refreshList(list: Stock[], opts: { isRetry?: boolean } = {}) {
    if (list.length === 0) {
      toast.info(WATCHLIST_NO_TICKER_TOAST);
      return;
    }
    const label = opts.isRetry ? "Retrying" : "Updating";
    const toastId = toast.loading(`${label} ${list.length} ticker…`);
    const results = await Promise.all(
      list.map(async (s) => {
        const r = await fetchTickerForRow(s.id, s.ticker.trim().toUpperCase(), { silent: true });
        return { ...r, id: s.id };
      }),
    );
    const failed = results.filter((r) => !r.ok);

    if (failed.length === 0) {
      toast.success(`Successfully updated ${results.length} ticker`, { id: toastId });
    } else if (failed.length === results.length) {
      toast.error(`Failed to update all tickers (${failed.length})`, {
        id: toastId,
        description: failed
          .slice(0, 3)
          .map((f) => `${f.ticker}: ${f.error}`)
          .join(" · "),
      });
    } else {
      toast.warning(`${results.length - failed.length} succeeded, ${failed.length} failed`, {
        id: toastId,
        description: failed
          .slice(0, 3)
          .map((f) => `${f.ticker}: ${f.error}`)
          .join(" · "),
      });
    }
  }

  async function refreshAll() {
    const list = stocks.filter((s) => s.ticker.trim() && !s.manualPrice);
    await refreshList(list);
  }

  function loadFromTemplate(stocks: Stock[]) {
    setStocks(stocks);
    setTimeout(() => {
      stocks
        .filter((s) => s.ticker.trim() && !s.manualPrice)
        .forEach((s) => fetchTickerForRow(s.id, s.ticker.trim().toUpperCase()));
    }, 0);
  }

  function reloadFromStorage() {
    const s = loadBasket();
    setStocks(s.stocks);
    setLastRefresh(s.lastRefresh);
    setTemplatesRefreshTrigger((n) => n + 1);
    didInitialFetch.current = false;
  }

  function copyFormula() {
    const f = formulaRef.current;
    if (!f) {
      toast.info("No formula to copy yet");
      return;
    }
    navigator.clipboard
      .writeText(f)
      .then(() => toast.success("Formula copied"))
      .catch(() => toast.error("Failed to copy"));
  }

  function shareWatchlist() {
    const withTicker = stocks.filter((s) => s.ticker.trim());
    if (withTicker.length === 0) {
      toast.info("Add stocks first before sharing");
      return;
    }
    const url = buildShareUrl(withTicker);
    trackActivation("shareClicked", { watchlist_size: String(withTicker.length) });
    navigator.clipboard
      .writeText(url)
      .then(() => toast.success("Watchlist link copied", { description: url }))
      .catch(() => toast.error("Failed to copy link"));
  }

  // Global keyboard shortcuts
  useShortcuts([
    { key: "n", handler: () => quickAddRef.current?.focus() },

    { key: "r", shift: true, handler: () => refreshAll() },
    {
      key: "f",
      shift: true,
      handler: () =>
        setSettings((s) => ({
          ...s,
          weightMode: s.weightMode === "mcap" ? "freefloat" : "mcap",
        })),
    },
    { key: "s", shift: true, handler: () => setSaveDialogTrigger((n) => n + 1) },
    { key: "c", shift: true, allowInInput: true, handler: () => copyFormula() },
    {
      key: "z",
      ctrlOrMeta: true,
      allowInInput: true,
      handler: () => {
        if (!resetSnapshotRef.current) return;
        undoReset();
      },
    },
    { key: "?", allowInInput: true, handler: () => setShortcutsOpen(true) },
  ]);

  const setMode = useCallback(
    (weightMode: WeightMode) => setSettings((s) => ({ ...s, weightMode })),
    [],
  );
  const setSort = useCallback((sort: SortKey) => setSettings((s) => ({ ...s, sort })), []);

  const hasRows = enriched.rows.length > 0;
  const isMobile = useIsMobile();

  return (
    <div className="relative flex min-h-screen flex-col bg-background text-foreground">
      <Toaster
        position={isMobile ? "bottom-center" : "top-center"}
        richColors
        closeButton
        duration={isMobile ? 3500 : 3000}
        mobileOffset={{ bottom: "16px", left: "12px", right: "12px" }}
        toastOptions={{ className: "text-sm" }}
      />
      <AppHeader
        actions={
          <>
            <TemplatesMenu
              currentStocks={stocks}
              onLoadTemplate={loadFromTemplate}
              saveDialogTrigger={saveDialogTrigger}
              templatesRefreshTrigger={templatesRefreshTrigger}
            />
            <SettingsMenu
              onAfterImport={reloadFromStorage}
              onOpenShortcuts={() => setShortcutsOpen(true)}
            />
          </>
        }
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-3 pt-5 sm:px-5 sm:pt-8 lg:px-6">
        <h1 className="sr-only">Index Builder — Kalkulator Watchlist Saham IDX</h1>

        {/* Stats */}
        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <StatCard
              label="Total Market Cap"
              value={formatIDR(enriched.total)}
              icon={TrendingUp}
            />
            <StatCard
              label="Largest Weight"
              icon={Crown}
              value={
                enriched.largest.weight > 0
                  ? `${enriched.largest.ticker} · ${formatPct(enriched.largest.weight)}`
                  : "—"
              }
            />
            <StatCard label="Components" icon={Layers} value={String(stocks.length)} />
          </div>
        </section>

        {/* Watchlist */}
        <section className="mt-6">
          {/* Quick add bar */}
          <div className="mb-3">
            <QuickAddBar
              ref={quickAddRef}
              onAdd={addTicker}
              onReset={resetWatchlist}
              hasStocks={stocks.length > 0}
            />
          </div>

          {hasRows ? (
            <div className="mb-3">
              <WeightControls
                mode={settings.weightMode}
                onModeChange={setMode}
                sort={settings.sort}
                onSortChange={setSort}
                onRefresh={refreshAll}
                refreshing={loadingIds.size > 0}
                onSaveWatchlist={() => setSaveDialogTrigger((n) => n + 1)}
              />
            </div>
          ) : null}

          <div className="space-y-2.5">
            {!hydrated ? (
              <StockListSkeleton count={3} />
            ) : !hasRows ? (
              <EmptyWatchlist onLoadPreset={loadPreset} />
            ) : enriched.total === 0 && loadingIds.size === 0 ? (
              <>
                <div className="rounded-xl border border-dashed border-primary/30 bg-primary/5 p-4 text-center">
                  <p className="text-sm font-medium text-foreground">No price data yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Press the refresh icon above or re-commit ticker to fetch the latest price.
                  </p>
                </div>
                {sortedRows.map((r) => {
                  const h = getRowHandlers(r.id);
                  return (
                    <StockRow
                      key={r.id}
                      stock={r}
                      marketCap={r.marketCap}
                      weight={r.weight}
                      loading={loadingIds.has(r.id)}
                      lastFetchedAt={fetchedAt[r.id] ?? null}
                      weightMode={settings.weightMode}
                      dailyChange={dailyChanges[r.id] ?? null}
                      stale={staleIds.has(r.id)}
                      flash={flashIds.has(r.id) ? flashKind : null}
                      onChange={h.onChange}
                      onCommitTicker={h.onCommitTicker}
                      onRemove={h.onRemove}
                      onCommitPrice={h.onCommitPrice}
                      onEnableAuto={h.onEnableAuto}
                    />
                  );
                })}
              </>
            ) : sortedRows.length > 15 ? (
              <VirtualStockList
                rows={sortedRows}
                loadingIds={loadingIds}
                fetchedAt={fetchedAt}
                weightMode={settings.weightMode}
                dailyChanges={dailyChanges}
                staleIds={staleIds}
                flashIds={flashIds}
                flashKind={flashKind}
                getRowHandlers={getRowHandlers}
              />
            ) : (
              sortedRows.map((r) => {
                const h = getRowHandlers(r.id);
                return (
                  <StockRow
                    key={r.id}
                    stock={r}
                    marketCap={r.marketCap}
                    weight={r.weight}
                    loading={loadingIds.has(r.id)}
                    lastFetchedAt={fetchedAt[r.id] ?? null}
                    weightMode={settings.weightMode}
                    dailyChange={dailyChanges[r.id] ?? null}
                    stale={staleIds.has(r.id)}
                    flash={flashIds.has(r.id) ? flashKind : null}
                    onChange={h.onChange}
                    onCommitTicker={h.onCommitTicker}
                    onRemove={h.onRemove}
                    onCommitPrice={h.onCommitPrice}
                    onEnableAuto={h.onEnableAuto}
                  />
                );
              })
            )}
          </div>

          {/* Formula — grand total output */}
          {hasRows && (
            <div className="mt-8">
              <FloatingFormula formula={formula} pineScript={pineScript} onShare={shareWatchlist} />
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Nilai indeks = 1.000 saat formula disalin. Salin ulang setelah mengubah daftar saham.
              </p>
            </div>
          )}
        </section>

        <div className="mt-auto pt-6 sm:pt-8">
          <DynamicFooter />
        </div>
      </main>

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <TelegramInvite />
    </div>
  );
}
