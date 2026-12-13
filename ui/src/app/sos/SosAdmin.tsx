"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { getSupabase, isStaff } from "../../lib/supabase";
import { Notice, SignIn } from "../services/ServicesAdmin";

type SosStatus = "open" | "acknowledged" | "resolved";

interface SosRow {
  id: string;
  status: SosStatus;
  created_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
  outcome: string | null;
  raised_by_role: "customer" | "pro";
  job_id: string;
  job_status: string;
  job_on_hold: boolean;
  trade: string;
  site_address: string;
  site_lat: number | null;
  site_lng: number | null;
  device_lat: number | null;
  device_lng: number | null;
  device_accuracy_m: number | null;
  customer_name: string | null;
  customer_phone: string | null;
  pro_name: string | null;
  pro_phone: string | null;
}

const POLL_MS = 10_000;

const STATUS_STYLE: Record<SosStatus, string> = {
  open: "bg-[#B3261E] text-white",
  acknowledged: "bg-[#FFF3D6] text-[#8A6100]",
  resolved: "bg-[#E9EDF3] text-[#4E5A6E]",
};

function ago(iso: string, now: number): string {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

const mapLink = (lat: number, lng: number) =>
  `https://www.google.com/maps?q=${lat},${lng}`;

export function SosAdmin() {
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
          <span className="font-semibold">SOS</span>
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
            Add Fixzeo.Admin/ui/.env.local with the project URL and publishable
            key, then restart.
          </Notice>
        ) : !ready ? (
          <p className="text-[#5E6A7E]">Loading…</p>
        ) : !session ? (
          <SignIn />
        ) : !isStaff(session.user.app_metadata) ? (
          <Notice title="This account is not staff">
            Only staff accounts can see SOS alerts.
          </Notice>
        ) : (
          <Queue />
        )}
      </main>
    </div>
  );
}

function Queue() {
  const supabase = getSupabase()!;
  const [rows, setRows] = useState<SosRow[] | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(
    () =>
      supabase
        .rpc("staff_sos_events", { p_include_resolved: showResolved })
        .then(({ data, error: err }) => {
          setNow(Date.now());
          if (err) {
            setError(err.message);
            return;
          }
          setError(null);
          setRows(data as SosRow[]);
        }),
    [supabase, showResolved],
  );

  useEffect(() => {
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  const open = rows?.filter((r) => r.status === "open").length ?? 0;
  useEffect(() => {
    document.title = open ? `(${open}) SOS · Fixzeo Ops` : "SOS · Fixzeo Ops";
  }, [open]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">Safety alerts</h1>
        {open ? (
          <span className="animate-pulse rounded-full bg-[#B3261E] px-3 py-1 text-sm font-bold text-white">
            {open} open
          </span>
        ) : null}
        <label className="ml-auto flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showResolved}
            onChange={(e) => setShowResolved(e.target.checked)}
          />
          Show resolved
        </label>
      </div>
      <p className="text-sm text-[#5E6A7E]">
        Refreshes every 10 seconds. Call the person who raised it first. If
        anyone is in danger, tell them to call 112.
      </p>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : rows.length === 0 ? (
        <div className="rounded-3xl border border-[#E3E8EF] bg-white p-8 text-center text-[#5E6A7E]">
          No {showResolved ? "" : "open "}SOS alerts.
        </div>
      ) : (
        rows.map((r) => (
          <SosCard key={r.id} row={r} now={now} onChanged={load} />
        ))
      )}
    </div>
  );
}

function SosCard({
  row,
  now,
  onChanged,
}: {
  row: SosRow;
  now: number;
  onChanged: () => PromiseLike<void>;
}) {
  const supabase = getSupabase()!;
  const [outcome, setOutcome] = useState("");
  const [release, setRelease] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const act = async (fn: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true);
    setError(null);
    const { error: err } = await fn();
    setBusy(false);
    if (err) setError(err.message);
    else await onChanged();
  };

  const raiser =
    row.raised_by_role === "customer"
      ? { label: "Customer", name: row.customer_name, phone: row.customer_phone }
      : { label: "Pro", name: row.pro_name, phone: row.pro_phone };
  const other =
    row.raised_by_role === "customer"
      ? { label: "Pro", name: row.pro_name, phone: row.pro_phone }
      : { label: "Customer", name: row.customer_name, phone: row.customer_phone };

  return (
    <article
      className={`rounded-3xl border bg-white p-6 shadow-sm ${row.status === "open" ? "border-2 border-[#B3261E]" : "border-[#E3E8EF]"}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${STATUS_STYLE[row.status]}`}
        >
          {row.status}
        </span>
        <span className="font-bold">
          Raised by {raiser.label.toLowerCase()}
        </span>
        <span className="text-sm text-[#5E6A7E]">
          {ago(row.created_at, now)} · {row.trade} · job {row.job_status}
          {row.job_on_hold ? " (on hold)" : ""}
        </span>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Person {...raiser} first />
        <Person {...other} />
      </div>

      <div className="mt-4 rounded-2xl bg-[#F5F7FB] p-4 text-sm">
        <p className="font-semibold">Job site</p>
        <p className="mt-1">{row.site_address}</p>
        <div className="mt-2 flex flex-wrap gap-4">
          {row.site_lat != null && row.site_lng != null ? (
            <a
              className="font-semibold text-[#1D3B6F] underline"
              href={mapLink(row.site_lat, row.site_lng)}
              target="_blank"
              rel="noreferrer"
            >
              Job site on map
            </a>
          ) : null}
          {row.device_lat != null && row.device_lng != null ? (
            <a
              className="font-semibold text-[#1D3B6F] underline"
              href={mapLink(row.device_lat, row.device_lng)}
              target="_blank"
              rel="noreferrer"
            >
              Phone position
              {row.device_accuracy_m != null
                ? ` (±${row.device_accuracy_m} m)`
                : ""}
            </a>
          ) : (
            <span className="text-[#5E6A7E]">No phone position sent</span>
          )}
        </div>
      </div>

      {row.status === "resolved" ? (
        <p className="mt-4 text-sm">
          <b>Outcome:</b> {row.outcome}
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          {row.status === "open" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                act(() => supabase.rpc("acknowledge_sos", { p_id: row.id }))
              }
              className="self-start rounded-full bg-[#B3261E] px-5 py-2.5 font-semibold text-white hover:bg-[#8E1E18] disabled:opacity-40"
            >
              I&apos;m on it
            </button>
          ) : null}
          <textarea
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
            maxLength={1000}
            rows={2}
            placeholder="What happened and what you did (required to resolve)"
            className="rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm outline-none focus:border-[#1D3B6F]"
          />
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={release}
                onChange={(e) => setRelease(e.target.checked)}
              />
              Let the job continue
            </label>
            <button
              type="button"
              disabled={busy || outcome.trim().length < 3}
              onClick={() =>
                act(() =>
                  supabase.rpc("resolve_sos", {
                    p_id: row.id,
                    p_outcome: outcome,
                    p_release_job: release,
                  }),
                )
              }
              className="rounded-full bg-[#1D3B6F] px-5 py-2.5 font-semibold text-white hover:bg-[#13294B] disabled:opacity-40"
            >
              Resolve
            </button>
          </div>
        </div>
      )}
      {error ? <p className="mt-2 text-sm text-[#B3261E]">{error}</p> : null}
    </article>
  );
}

function Person({
  label,
  name,
  phone,
  first = false,
}: {
  label: string;
  name: string | null;
  phone: string | null;
  first?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[#E3E8EF] p-4">
      <p className="text-xs font-semibold uppercase text-[#5E6A7E]">
        {label}
        {first ? " · call first" : ""}
      </p>
      <p className="mt-1 font-bold">{name ?? "No name"}</p>
      {phone ? (
        <a
          href={`tel:${phone}`}
          className="mt-1 inline-block font-semibold text-[#1D3B6F] underline"
        >
          {phone}
        </a>
      ) : (
        <p className="mt-1 text-sm text-[#5E6A7E]">No phone</p>
      )}
    </div>
  );
}
