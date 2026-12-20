"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { getSupabase, isStaff } from "../../lib/supabase";
import { MaterialReview } from "../shops/ShopsAdmin";
import { Notice, SignIn } from "../services/ServicesAdmin";

type Tab = "blocks" | "local" | "disputes" | "products" | "equivalents" | "types";

const TABS: [Tab, string][] = [
  ["blocks", "Blocked jobs"],
  ["local", "Local purchases"],
  ["disputes", "Local disputes"],
  ["products", "Products"],
  ["equivalents", "Equivalents"],
  ["types", "Material types"],
];

const ERRORS: Record<string, string> = {
  not_found: "Not found, or this account is not staff. Refresh.",
  invalid_step: "Already settled, or the note is missing (3 to 500 characters).",
  invalid_part: "Pick two different active catalogue parts.",
};

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
}

function rupees(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return "-";
  const value = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

const BTN_PRIMARY = "rounded-full bg-[#1B7A43] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";
const BTN_DANGER = "rounded-full bg-[#B3261E] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";
const BTN_PLAIN = "rounded-full border border-[#E3E8EF] px-4 py-2 text-sm font-semibold hover:bg-[#EEF2F8] disabled:opacity-40";
const INPUT = "rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm";

export function MaterialsAdmin() {
  const supabase = getSupabase();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [supabase]);

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#0E1A2E]">
      <header className="sticky top-0 z-10 border-b border-[#E3E8EF] bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#1D3B6F] text-lg font-black text-white">F</span>
            <span className="text-lg font-extrabold tracking-tight">Fixzeo Ops</span>
          </Link>
          <span className="text-[#A6B0C0]">/</span>
          <span className="font-semibold">Materials</span>
          {session ? (
            <button
              type="button"
              onClick={() => supabase?.auth.signOut()}
              className="ml-auto rounded-full border border-[#E3E8EF] px-4 py-1.5 text-sm font-medium hover:bg-[#EEF2F8]"
            >
              Sign out
            </button>
          ) : null}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">
        {!supabase ? (
          <Notice title="Connect the dashboard to Supabase">Add ui/.env.local with the project URL and publishable key, then restart.</Notice>
        ) : !ready ? (
          <p className="text-[#5E6A7E]">Loading…</p>
        ) : !session ? (
          <SignIn />
        ) : !isStaff(session.user.app_metadata) ? (
          <Notice title="This account is not staff">Only staff accounts can manage materials.</Notice>
        ) : (
          <Materials />
        )}
      </main>
    </div>
  );
}

function Materials() {
  const [tab, setTab] = useState<Tab>("blocks");
  return (
    <section className="flex flex-col gap-5">
      <h1 className="text-2xl font-extrabold">Materials</h1>
      <p className="text-sm text-[#5E6A7E]">
        Direct Service materials: jobs that cannot finish, local-shop purchases and their receipts, the products partner shops list, which
        material types may stand in for each other, and new material types.
      </p>
      <div className="flex flex-wrap gap-2">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === key ? "bg-[#1D3B6F] text-white" : "border border-[#E3E8EF] bg-white hover:bg-[#EEF2F8]"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "blocks" ? <Blocks /> : null}
      {tab === "local" ? <LocalPurchases /> : null}
      {tab === "disputes" ? <LocalDisputes /> : null}
      {tab === "products" ? <Products /> : null}
      {tab === "equivalents" ? <Equivalents /> : null}
      {tab === "types" ? <MaterialReview /> : null}
    </section>
  );
}

/** Polls an RPC every 30 seconds. */
function useRpc<T>(name: string, args: Record<string, unknown>) {
  const supabase = getSupabase()!;
  const [rows, setRows] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(args);
  const load = useCallback(
    () =>
      supabase.rpc(name, JSON.parse(key) as Record<string, unknown>).then(({ data, error: err }) => {
        if (err) {
          setError(ERRORS[err.message] ?? err.message);
          return;
        }
        setError(null);
        setRows(data as T[]);
      }),
    [supabase, name, key],
  );
  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, [load]);
  return { rows, error, setError, load };
}

// ---------------------------------------------------------------- Blocked jobs

interface BlockRow {
  id: string;
  case_id: string;
  reason: string;
  status: "open" | "resolved";
  resolution: string | null;
  created_at: string;
  title: string;
  trade: string;
  pro_name: string | null;
  lines: { item_id: string; part_name: string; status: string; qty: number; declined: boolean }[];
}

/**
 * A job whose material nobody could supply (or the customer declined every option). Nothing is charged and nothing is
 * cancelled by the system: staff either drop the lines (the job can then finish) or only close the item.
 */
function Blocks() {
  const supabase = getSupabase()!;
  const { rows, error, setError, load } = useRpc<BlockRow>("staff_material_blocks", { p_status: "open" });
  const [note, setNote] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  async function resolve(id: string, action: "cancel_lines" | "dismiss") {
    setBusy(id);
    setError(null);
    const { error: err } = await supabase.rpc("staff_resolve_material_block", { p_id: id, p_action: action, p_note: note[id] ?? "" });
    setBusy(null);
    if (err) {
      setError(ERRORS[err.message] ?? err.message);
      return;
    }
    await load();
  }

  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-[#E3E8EF] bg-white p-5">
      <h2 className="text-xl font-extrabold">Jobs that cannot finish for a material</h2>
      <p className="text-sm text-[#5E6A7E]">
        The expert reported that no acceptable option exists. Nobody is charged for it. Dropping the lines lets the job finish without the
        material; closing only ends this item and leaves the lines as they are.
      </p>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-[#5E6A7E]">Nothing is blocked.</p>
      ) : (
        rows.map((r) => (
          <article key={r.id} className="rounded-2xl border border-[#E3E8EF] p-4">
            <div className="flex flex-wrap items-center gap-3">
              <b>{r.title}</b>
              <span className="rounded-full bg-[#EEF2F8] px-3 py-1 text-xs font-bold uppercase">{r.trade}</span>
              <span className="ml-auto text-sm text-[#5E6A7E]">
                {r.pro_name ?? "No expert"} · {when(r.created_at)}
              </span>
            </div>
            <p className="mt-2 text-sm">
              <b>Reason:</b> {r.reason}
            </p>
            <ul className="mt-2 text-sm text-[#5E6A7E]">
              {r.lines.map((l) => (
                <li key={l.item_id}>
                  {l.part_name} × {l.qty} · {l.status.replace("_", " ")}
                  {l.declined ? " · declined by the customer" : ""}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                value={note[r.id] ?? ""}
                onChange={(e) => setNote({ ...note, [r.id]: e.target.value })}
                maxLength={500}
                placeholder="What was agreed (required)"
                className={`min-w-64 flex-1 ${INPUT}`}
              />
              <button type="button" disabled={busy === r.id || (note[r.id] ?? "").trim().length < 3} onClick={() => resolve(r.id, "cancel_lines")} className={BTN_PRIMARY}>
                Drop the lines
              </button>
              <button type="button" disabled={busy === r.id || (note[r.id] ?? "").trim().length < 3} onClick={() => resolve(r.id, "dismiss")} className={BTN_PLAIN}>
                Close only
              </button>
            </div>
          </article>
        ))
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Local purchases

interface LocalRow {
  item_id: string;
  case_id: string;
  status: string;
  created_at: string;
  part_name: string;
  generic_part: boolean;
  product: string | null;
  brand: string | null;
  shop_name: string | null;
  shop_area: string | null;
  reason: string | null;
  pro_name: string | null;
  qty: number;
  qty_purchased: number | null;
  qty_consumed: number;
  approved_unit_price_paise: number | null;
  receipt_amount_paise: number | null;
  charged_unit_price_paise: number | null;
  receipt_path: string | null;
  receipt_unit_price_paise: number | null;
  typical_unit_price_paise: number | null;
  unsuitable_notes: { shop_id: string; reason: string; at: string }[];
}

/** Opens a receipt through a short-lived link: the bucket is private and only staff, the expert and the customer can read it. */
async function openReceipt(path: string): Promise<string | null> {
  const supabase = getSupabase()!;
  const { data, error } = await supabase.storage.from("material-receipts").createSignedUrl(path, 120);
  if (error || !data) return error?.message ?? "Could not open the receipt.";
  window.open(data.signedUrl, "_blank", "noopener");
  return null;
}

/** Every local purchase: the approved price against the receipt and what was charged, with the receipt to check. */
function LocalPurchases() {
  const [status, setStatus] = useState<string>("");
  const { rows, error } = useRpc<LocalRow>("staff_local_purchases", { p_status: status || null });
  const [receiptError, setReceiptError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-[#E3E8EF] bg-white p-5">
      <h2 className="text-xl font-extrabold">Local-shop purchases</h2>
      <p className="text-sm text-[#5E6A7E]">
        Bought at a shop that is not a Fixzeo partner. The customer is charged the lower of the approved and the receipt price. There is no
        shop order, ledger row or commission, and the expert keeps the money.
      </p>
      <div className="flex flex-wrap gap-2">
        {[
          ["", "All"],
          ["requested", "Waiting for the customer"],
          ["approved_local", "To be bought"],
          ["issued", "Bought"],
          ["consumed", "Billed"],
          ["disputed", "Disputed"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatus(key)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${status === key ? "bg-[#1D3B6F] text-white" : "border border-[#E3E8EF] hover:bg-[#EEF2F8]"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {error || receiptError ? <p className="text-sm text-[#B3261E]">{error ?? receiptError}</p> : null}
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-[#5E6A7E]">No local purchases.</p>
      ) : (
        rows.map((r) => {
          const over = r.receipt_unit_price_paise !== null && r.approved_unit_price_paise !== null && r.receipt_unit_price_paise > r.approved_unit_price_paise;
          return (
            <article key={r.item_id} className="rounded-2xl border border-[#E3E8EF] p-4">
              <div className="flex flex-wrap items-center gap-3">
                <b>{r.product ?? r.part_name}</b>
                {r.generic_part ? <span className="rounded-full bg-[#FFF2CC] px-3 py-1 text-xs font-bold uppercase text-[#8A6100]">Other material</span> : null}
                <span className="rounded-full bg-[#EEF2F8] px-3 py-1 text-xs font-bold uppercase">{r.status.replace("_", " ")}</span>
                <span className="ml-auto text-sm text-[#5E6A7E]">{when(r.created_at)}</span>
              </div>
              <p className="mt-2 text-sm">
                <b>Shop:</b> {r.shop_name}
                {r.shop_area ? ` (${r.shop_area})` : ""} · <b>Expert:</b> {r.pro_name ?? "-"}
              </p>
              <p className="text-sm text-[#5E6A7E]">
                Needed type: {r.part_name}
                {r.brand ? ` · brand ${r.brand}` : ""}
                {r.reason && r.reason !== "no_registered_shop" ? ` · why: ${r.reason}` : ""}
              </p>
              <p className="text-sm">
                Approved {rupees(r.approved_unit_price_paise)} each · receipt {rupees(r.receipt_amount_paise)} for {r.qty_purchased ?? "-"} (
                {rupees(r.receipt_unit_price_paise)} each) · charged {rupees(r.charged_unit_price_paise)} each · used {r.qty_consumed}
                {r.typical_unit_price_paise !== null ? ` · typical ${rupees(r.typical_unit_price_paise)}` : ""}
              </p>
              {over ? <p className="text-sm font-semibold text-[#8A6100]">The receipt is above the approved price, so the approved price is charged.</p> : null}
              {r.unsuitable_notes.length > 0 ? (
                <p className="text-sm text-[#5E6A7E]">
                  Registered shops set aside by the expert: {r.unsuitable_notes.map((n) => n.reason).join("; ")}
                </p>
              ) : null}
              {r.receipt_path ? (
                <button
                  type="button"
                  onClick={async () => setReceiptError(await openReceipt(r.receipt_path!))}
                  className={`mt-2 ${BTN_PLAIN}`}
                >
                  View receipt
                </button>
              ) : null}
            </article>
          );
        })
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Local disputes

interface DisputeRow {
  id: string;
  item_id: string;
  reason: string;
  detail: string;
  status: string;
  created_at: string;
  part_name: string;
  shop_name: string | null;
  pro_name: string | null;
  source: string;
}

/**
 * A customer questioned a local purchase. Staff look at the receipt, then either charge it as recorded or charge none of it.
 * Nothing else changes: no fee is created.
 */
function LocalDisputes() {
  const supabase = getSupabase()!;
  const disputes = useRpc<DisputeRow>("staff_disputes", { p_status: "open" });
  const purchases = useRpc<LocalRow>("staff_local_purchases", { p_status: "disputed" });
  const [note, setNote] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const rows = disputes.rows?.filter((d) => d.source === "local") ?? null;

  async function resolve(id: string, action: "charge_as_is" | "charge_none") {
    setBusy(id);
    disputes.setError(null);
    const { error: err } = await supabase.rpc("staff_resolve_local_dispute", { p_dispute_id: id, p_action: action, p_note: note[id] ?? "" });
    setBusy(null);
    if (err) {
      disputes.setError(ERRORS[err.message] ?? err.message);
      return;
    }
    await Promise.all([disputes.load(), purchases.load()]);
  }

  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-[#E3E8EF] bg-white p-5">
      <h2 className="text-xl font-extrabold">Local purchase disputes</h2>
      <p className="text-sm text-[#5E6A7E]">
        The customer flagged a local purchase. Nothing is charged for it until you decide: charge it as recorded (the lower of the approved
        and the receipt price) or charge none of it.
      </p>
      {disputes.error || receiptError ? <p className="text-sm text-[#B3261E]">{disputes.error ?? receiptError}</p> : null}
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-[#5E6A7E]">No open disputes.</p>
      ) : (
        rows.map((d) => {
          const p = purchases.rows?.find((x) => x.item_id === d.item_id);
          return (
            <article key={d.id} className="rounded-2xl border border-[#E3E8EF] p-4">
              <div className="flex flex-wrap items-center gap-3">
                <b>{p?.product ?? d.part_name}</b>
                <span className="rounded-full bg-[#FBE4E2] px-3 py-1 text-xs font-bold uppercase text-[#B3261E]">{d.reason.replace("_", " ")}</span>
                <span className="ml-auto text-sm text-[#5E6A7E]">{when(d.created_at)}</span>
              </div>
              <p className="mt-2 text-sm">
                <b>Shop:</b> {d.shop_name ?? "-"} · <b>Expert:</b> {d.pro_name ?? "-"}
              </p>
              <p className="text-sm text-[#5E6A7E]">Customer says: {d.detail}</p>
              {p ? (
                <p className="text-sm">
                  Approved {rupees(p.approved_unit_price_paise)} each · receipt {rupees(p.receipt_amount_paise)} for {p.qty_purchased ?? "-"} · would charge{" "}
                  {rupees(p.charged_unit_price_paise)} each × {p.qty_consumed}
                </p>
              ) : null}
              {p?.receipt_path ? (
                <button type="button" onClick={async () => setReceiptError(await openReceipt(p.receipt_path!))} className={`mt-2 ${BTN_PLAIN}`}>
                  View receipt
                </button>
              ) : null}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  value={note[d.id] ?? ""}
                  onChange={(e) => setNote({ ...note, [d.id]: e.target.value })}
                  maxLength={500}
                  placeholder="Decision note (required)"
                  className={`min-w-64 flex-1 ${INPUT}`}
                />
                <button type="button" disabled={busy === d.id || (note[d.id] ?? "").trim().length < 3} onClick={() => resolve(d.id, "charge_as_is")} className={BTN_PRIMARY}>
                  Charge as recorded
                </button>
                <button type="button" disabled={busy === d.id || (note[d.id] ?? "").trim().length < 3} onClick={() => resolve(d.id, "charge_none")} className={BTN_DANGER}>
                  Charge none of it
                </button>
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Products

interface ProductRow {
  id: string;
  shop_id: string;
  shop_name: string;
  part_name: string;
  name: string;
  brand: string | null;
  model: string | null;
  price_paise: number;
  stock_qty: number;
  is_available: boolean;
  hidden_by_staff: boolean;
}

/** What partner shops list. Staff can hide a product that is wrong or unsafe; the shop cannot show it again until staff release it. */
function Products() {
  const supabase = getSupabase()!;
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const { rows, error, setError, load } = useRpc<ProductRow>("staff_products", { p_shop_id: null, p_query: query || null });
  const [busy, setBusy] = useState<string | null>(null);

  async function hide(id: string, hidden: boolean) {
    setBusy(id);
    setError(null);
    const { error: err } = await supabase.rpc("staff_hide_product", { p_inventory_id: id, p_hide: hidden });
    setBusy(null);
    if (err) {
      setError(ERRORS[err.message] ?? err.message);
      return;
    }
    await load();
  }

  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-[#E3E8EF] bg-white p-5">
      <h2 className="text-xl font-extrabold">Shop products</h2>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q.trim());
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or brand" className={`min-w-64 flex-1 ${INPUT}`} />
        <button type="submit" className={BTN_PLAIN}>
          Search
        </button>
      </form>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-[#5E6A7E]">No products.</p>
      ) : (
        rows.map((r) => (
          <article key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E3E8EF] p-4">
            <div className="min-w-56 flex-1">
              <b>{r.name}</b>
              <p className="text-sm text-[#5E6A7E]">
                {r.shop_name} · {r.part_name}
                {r.brand ? ` · ${r.brand}` : ""}
                {r.model ? ` ${r.model}` : ""}
              </p>
              <p className="text-sm">
                {rupees(r.price_paise)} · stock {r.stock_qty}
                {r.is_available ? "" : " · not for sale"}
              </p>
            </div>
            {r.hidden_by_staff ? <span className="rounded-full bg-[#FBE4E2] px-3 py-1 text-xs font-bold uppercase text-[#B3261E]">Hidden</span> : null}
            <button type="button" disabled={busy === r.id} onClick={() => hide(r.id, !r.hidden_by_staff)} className={r.hidden_by_staff ? BTN_PRIMARY : BTN_DANGER}>
              {r.hidden_by_staff ? "Release" : "Hide"}
            </button>
          </article>
        ))
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Equivalents

interface EquivalentRow {
  part_id: string;
  part_name: string;
  alt_part_id: string;
  alt_name: string;
  note: string | null;
}

/**
 * Two material types staff accept as standing in for each other. Without a record here a different type is never offered.
 * A pair works both ways, and the match is only for the type: brand, model and specifications still have to fit.
 */
function Equivalents() {
  const supabase = getSupabase()!;
  const { rows, error, setError, load } = useRpc<EquivalentRow>("staff_equivalents", {});
  const [parts, setParts] = useState<{ id: string; name_en: string }[]>([]);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase
      .from("parts")
      .select("id, name_en")
      .eq("status", "active")
      .eq("generic", false)
      .order("name_en")
      .then(({ data }) => setParts((data as { id: string; name_en: string }[]) ?? []));
  }, [supabase]);

  async function set(part: string, alt: string, on: boolean, why: string | null) {
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc("staff_set_equivalent", { p_part: part, p_alt: alt, p_on: on, p_note: why });
    setBusy(false);
    if (err) {
      setError(ERRORS[err.message] ?? err.message);
      return;
    }
    if (on) {
      setA("");
      setB("");
      setNote("");
    }
    await load();
  }

  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-[#E3E8EF] bg-white p-5">
      <h2 className="text-xl font-extrabold">Approved equivalent types</h2>
      <div className="flex flex-wrap items-center gap-2">
        <select value={a} onChange={(e) => setA(e.target.value)} className={INPUT}>
          <option value="">First type</option>
          {parts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name_en}
            </option>
          ))}
        </select>
        <span className="text-[#5E6A7E]">can stand in for</span>
        <select value={b} onChange={(e) => setB(e.target.value)} className={INPUT}>
          <option value="">Second type</option>
          {parts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name_en}
            </option>
          ))}
        </select>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Note (optional)" className={`min-w-48 flex-1 ${INPUT}`} />
        <button type="button" disabled={busy || !a || !b || a === b} onClick={() => set(a, b, true, note.trim() || null)} className={BTN_PRIMARY}>
          Record
        </button>
      </div>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-[#5E6A7E]">No equivalents recorded. Only the exact type is ever offered.</p>
      ) : (
        rows.map((r) => (
          <article key={`${r.part_id}:${r.alt_part_id}`} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E3E8EF] p-4">
            <span className="min-w-56 flex-1">
              <b>{r.part_name}</b> ⇄ <b>{r.alt_name}</b>
              {r.note ? <span className="block text-sm text-[#5E6A7E]">{r.note}</span> : null}
            </span>
            <button type="button" disabled={busy} onClick={() => set(r.part_id, r.alt_part_id, false, null)} className={BTN_PLAIN}>
              Remove
            </button>
          </article>
        ))
      )}
    </div>
  );
}
