"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { getSupabase, isStaff } from "../../lib/supabase";
import { Notice, SignIn } from "../services/ServicesAdmin";

interface ClaimRow {
  id: string;
  case_id: string;
  status: "open" | "in_progress" | "resolved" | "rejected";
  description: string;
  resolution_note: string | null;
  created_at: string;
  resolved_at: string | null;
  title: string | null;
  trade: string | null;
  job_type: string | null;
  work_done_at: string | null;
  guarantee_days: number | null;
  customer_name: string | null;
  customer_phone: string | null;
  pro_name: string | null;
  pro_phone: string | null;
  shop_name: string | null;
  shop_phone: string | null;
}

interface CashRow {
  pro_id: string;
  name: string | null;
  phone: string | null;
  jobs: number;
  amount_paise: number;
}

const STATUS_LABEL: Record<string, string> = {
  open: "Open",
  in_progress: "In progress",
  resolved: "Resolved",
  rejected: "Rejected",
};

const SERVER_ERRORS: Record<string, string> = {
  not_found: "Not found, or this account is not staff. Refresh.",
  invalid_step: "This claim can no longer be changed that way. Refresh.",
  invalid_claim: "Write a note of 1 to 500 characters first.",
};

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function rupees(paise: number): string {
  const value = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function ClaimsAdmin() {
  const supabase = getSupabase();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) =>
      setSession(s),
    );
    return () => data.subscription.unsubscribe();
  }, [supabase]);

  return (
    <div className="min-h-screen bg-[#F5F7FB] text-[#0E1A2E]">
      <header className="sticky top-0 z-10 border-b border-[#E3E8EF] bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#1D3B6F] text-lg font-black text-white">
              F
            </span>
            <span className="text-lg font-extrabold tracking-tight">
              Fixzeo Ops
            </span>
          </Link>
          <span className="text-[#A6B0C0]">/</span>
          <span className="font-semibold">Claims and cash</span>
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
          <Notice title="Connect the dashboard to Supabase">
            Add ui/.env.local with the project URL and publishable
            key, then restart.
          </Notice>
        ) : !ready ? (
          <p className="text-[#5E6A7E]">Loading…</p>
        ) : !session ? (
          <SignIn />
        ) : !isStaff(session.user.app_metadata) ? (
          <Notice title="This account is not staff">
            Only staff accounts can see claims and cash.
          </Notice>
        ) : (
          <ClaimsAndCash />
        )}
      </main>
    </div>
  );
}

function ClaimsAndCash() {
  const supabase = getSupabase()!;
  const [claims, setClaims] = useState<ClaimRow[] | null>(null);
  const [cash, setCash] = useState<CashRow[] | null>(null);
  const [claimsError, setClaimsError] = useState<string | null>(null);
  const [cashError, setCashError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(
    () =>
      Promise.all([
        supabase.rpc("staff_claims", { p_status: null }).then(
          ({ data, error }) => {
            if (error) {
              setClaimsError(error.message);
              return;
            }
            setClaimsError(null);
            setClaims(data as ClaimRow[]);
          },
        ),
        supabase.rpc("staff_cash_to_settle").then(({ data, error }) => {
          if (error) {
            setCashError(error.message);
            return;
          }
          setCashError(null);
          setCash(data as CashRow[]);
        }),
      ]).then(() => undefined),
    [supabase],
  );

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const visible =
    claims?.filter(
      (c) => showAll || c.status === "open" || c.status === "in_progress",
    ) ?? null;
  const openCount =
    claims?.filter((c) => c.status === "open").length ?? 0;

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold">Claims and cash</h1>
          <button
            type="button"
            onClick={() => load()}
            className="ml-auto rounded-full border border-[#E3E8EF] bg-white px-4 py-1.5 text-sm font-medium hover:bg-[#EEF2F8]"
          >
            Refresh
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-bold">Customer claims</h2>
          {openCount ? (
            <span className="rounded-full bg-[#FBE4E2] px-3 py-1 text-sm font-bold text-[#B3261E]">
              {openCount} open
            </span>
          ) : null}
          <div className="ml-auto flex gap-2">
            {(
              [
                [false, "Open"],
                [true, "All"],
              ] as const
            ).map(([all, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setShowAll(all)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold ${showAll === all ? "bg-[#1D3B6F] text-white" : "border border-[#E3E8EF] bg-white hover:bg-[#EEF2F8]"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm text-[#5E6A7E]">
          Warranty claims from customers. Call the customer and the expert,
          then start the claim and finish it with a note.
        </p>
        {claimsError ? (
          <p className="text-sm text-[#B3261E]">{claimsError}</p>
        ) : null}
        {visible === null ? (
          <p className="text-[#5E6A7E]">Loading…</p>
        ) : visible.length === 0 ? (
          <div className="rounded-3xl border border-[#E3E8EF] bg-white p-8 text-center text-[#5E6A7E]">
            {showAll ? "No claims yet." : "No open claims right now."}
          </div>
        ) : (
          visible.map((c) => (
            <ClaimCard key={c.id} claim={c} onChanged={load} />
          ))
        )}
      </section>

      <section className="flex flex-col gap-5">
        <h2 className="text-xl font-bold">Cash to settle</h2>
        <p className="text-sm text-[#5E6A7E]">
          Experts who collected cash from customers and owe it to Fixzeo.
          Mark an expert settled once the money has reached us.
        </p>
        {cashError ? (
          <p className="text-sm text-[#B3261E]">{cashError}</p>
        ) : null}
        {cash === null ? (
          <p className="text-[#5E6A7E]">Loading…</p>
        ) : cash.length === 0 ? (
          <div className="rounded-3xl border border-[#E3E8EF] bg-white p-8 text-center text-[#5E6A7E]">
            No cash to settle right now.
          </div>
        ) : (
          cash.map((r) => <CashRowCard key={r.pro_id} row={r} onChanged={load} />)
        )}
      </section>
    </div>
  );
}

function ClaimCard({
  claim,
  onChanged,
}: {
  claim: ClaimRow;
  onChanged: () => PromiseLike<void>;
}) {
  const supabase = getSupabase()!;
  const [mode, setMode] = useState<"resolved" | "rejected" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = claim.status === "open" || claim.status === "in_progress";

  async function send(status: string, text: string | null) {
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc("staff_resolve_claim", {
      p_claim_id: claim.id,
      p_status: status,
      p_note: text,
    });
    setBusy(false);
    if (err) {
      setError(SERVER_ERRORS[err.message] ?? err.message);
      return;
    }
    setMode(null);
    setNote("");
    await onChanged();
  }

  async function submitNote() {
    const text = note.trim();
    if (text.length < 1 || text.length > 500) {
      setError(SERVER_ERRORS.invalid_claim);
      return;
    }
    await send(mode!, text);
  }

  const badge =
    claim.status === "open"
      ? "bg-[#FBE4E2] text-[#B3261E]"
      : claim.status === "in_progress"
        ? "bg-[#FFF3D6] text-[#8A6100]"
        : claim.status === "resolved"
          ? "bg-[#E1F3E8] text-[#1B7A43]"
          : "bg-[#EEF2F8] text-[#5E6A7E]";

  return (
    <article className="rounded-3xl border border-[#E3E8EF] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${badge}`}
        >
          {STATUS_LABEL[claim.status] ?? claim.status}
        </span>
        <span className="text-lg font-bold">
          {[claim.trade, claim.title].filter(Boolean).join(" · ") || "Job"}
        </span>
        <span className="ml-auto text-sm text-[#5E6A7E]">
          Reported {when(claim.created_at)}
        </span>
      </div>
      <p className="mt-3 rounded-2xl bg-[#F5F7FB] p-3 text-sm">
        {claim.description}
      </p>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <p>
          <b>Customer:</b> {claim.customer_name ?? "Unknown"}{" "}
          {claim.customer_phone ? (
            <a
              href={`tel:${claim.customer_phone}`}
              className="font-semibold text-[#1D3B6F] underline"
            >
              {claim.customer_phone}
            </a>
          ) : null}
        </p>
        <p>
          <b>Expert:</b> {claim.pro_name ?? "Unknown"}{" "}
          {claim.pro_phone ? (
            <a
              href={`tel:${claim.pro_phone}`}
              className="font-semibold text-[#1D3B6F] underline"
            >
              {claim.pro_phone}
            </a>
          ) : null}
        </p>
        {claim.shop_name ? (
          <p>
            <b>Repaired at:</b> {claim.shop_name}{" "}
            {claim.shop_phone ? (
              <a
                href={`tel:${claim.shop_phone}`}
                className="font-semibold text-[#1D3B6F] underline"
              >
                {claim.shop_phone}
              </a>
            ) : null}
          </p>
        ) : null}
        <p>
          <b>Work done:</b>{" "}
          {claim.work_done_at ? when(claim.work_done_at) : "Not recorded"}
        </p>
        <p>
          <b>Guarantee:</b>{" "}
          {claim.guarantee_days !== null
            ? `${claim.guarantee_days} days`
            : "Not recorded"}
        </p>
      </div>
      {claim.resolution_note ? (
        <p className="mt-3 text-sm">
          <b>Note:</b> {claim.resolution_note}
          {claim.resolved_at ? ` (${when(claim.resolved_at)})` : ""}
        </p>
      ) : null}

      {active && mode === null ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {claim.status === "open" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => send("in_progress", null)}
              className="rounded-full bg-[#1D3B6F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#13294B] disabled:opacity-40"
            >
              Start
            </button>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => setMode("resolved")}
            className="rounded-full bg-[#1B7A43] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#145C32] disabled:opacity-40"
          >
            Resolve
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setMode("rejected")}
            className="rounded-full border border-[#B3261E] px-5 py-2.5 text-sm font-semibold text-[#B3261E] hover:bg-[#FBE4E2] disabled:opacity-40"
          >
            Reject
          </button>
        </div>
      ) : null}
      {mode ? (
        <div className="mt-4 flex flex-col gap-3">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder={
              mode === "resolved"
                ? "What was done to fix it (required)"
                : "Why the claim is rejected (required)"
            }
            className="rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm outline-none focus:border-[#1D3B6F]"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={submitNote}
              className={`rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40 ${mode === "resolved" ? "bg-[#1B7A43] hover:bg-[#145C32]" : "bg-[#B3261E] hover:bg-[#8E1E18]"}`}
            >
              {mode === "resolved" ? "Resolve claim" : "Reject claim"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode(null);
                setError(null);
              }}
              className="rounded-full border border-[#E3E8EF] px-5 py-2.5 text-sm font-semibold hover:bg-[#EEF2F8]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      {error ? <p className="mt-2 text-sm text-[#B3261E]">{error}</p> : null}
    </article>
  );
}

function CashRowCard({
  row,
  onChanged,
}: {
  row: CashRow;
  onChanged: () => PromiseLike<void>;
}) {
  const supabase = getSupabase()!;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Settling cannot be undone, so the first press asks and the second one does it (no browser dialog).
  const [asking, setAsking] = useState(false);
  const name = row.name ?? "this expert";

  async function settle() {
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc("staff_settle_cash", {
      p_pro_id: row.pro_id,
    });
    setBusy(false);
    setAsking(false);
    if (err) {
      setError(SERVER_ERRORS[err.message] ?? err.message);
      return;
    }
    await onChanged();
  }

  return (
    <article className="rounded-3xl border border-[#E3E8EF] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-lg font-bold">{row.name ?? "Unknown expert"}</span>
        {row.phone ? (
          <a
            href={`tel:${row.phone}`}
            className="text-sm font-semibold text-[#1D3B6F] underline"
          >
            {row.phone}
          </a>
        ) : null}
        <span className="text-sm text-[#5E6A7E]">
          {row.jobs} {row.jobs === 1 ? "job" : "jobs"}
        </span>
        <span className="ml-auto text-xl font-extrabold">
          {rupees(row.amount_paise)}
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={() => setAsking(true)}
          className="rounded-full bg-[#1B7A43] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#145C32] disabled:opacity-40"
        >
          Mark settled
        </button>
      </div>
      {asking ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-[#EEF2F8] p-4">
          <span className="text-sm font-semibold">
            Settle {rupees(row.amount_paise)} with {name}? This cannot be undone.
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={settle}
            className="rounded-full bg-[#1B7A43] px-5 py-2 text-sm font-semibold text-white hover:bg-[#145C32] disabled:opacity-40"
          >
            Yes, settle
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setAsking(false)}
            className="rounded-full border border-[#E3E8EF] bg-white px-5 py-2 text-sm font-semibold hover:bg-[#E3E8EF] disabled:opacity-40"
          >
            Cancel
          </button>
        </div>
      ) : null}
      {error ? <p className="mt-2 text-sm text-[#B3261E]">{error}</p> : null}
    </article>
  );
}
