"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { getSupabase, isStaff } from "../../lib/supabase";
import { Notice, SignIn } from "../services/ServicesAdmin";

type ProStatus =
  | "applied"
  | "verifying"
  | "training"
  | "active"
  | "paused"
  | "suspended"
  | "rejected";

interface ProRow {
  id: string;
  full_name: string;
  phone: string | null;
  trades: string[];
  status: ProStatus;
  level: number;
  is_online: boolean;
  created_at: string;
  jobs_done: number;
  live_job: boolean;
  last_note: string | null;
  last_changed_at: string | null;
}

const STATUS_LABEL: Record<ProStatus, string> = {
  applied: "Applied",
  verifying: "Verifying documents",
  training: "In training",
  active: "Active",
  paused: "Paused",
  suspended: "Suspended",
  rejected: "Rejected",
};

const STATUS_STYLE: Record<ProStatus, string> = {
  applied: "bg-[#FFF3D6] text-[#8A6100]",
  verifying: "bg-[#FFF3D6] text-[#8A6100]",
  training: "bg-[#FFF3D6] text-[#8A6100]",
  active: "bg-[#E3F4EA] text-[#1B7A43]",
  paused: "bg-[#E9EDF3] text-[#4E5A6E]",
  suspended: "bg-[#FBE4E2] text-[#B3261E]",
  rejected: "bg-[#E9EDF3] text-[#4E5A6E]",
};

/** Same steps the server allows (staff_set_pro_status). */
const NEXT: Record<ProStatus, ProStatus[]> = {
  applied: ["active", "verifying", "training", "rejected"],
  verifying: ["active", "training", "rejected"],
  training: ["active", "rejected"],
  active: ["paused", "suspended"],
  paused: ["active", "suspended"],
  suspended: ["active", "rejected"],
  rejected: ["applied"],
};

const ACTION_LABEL: Record<ProStatus, string> = {
  applied: "Reopen application",
  verifying: "Mark verifying",
  training: "Mark in training",
  active: "Approve (active)",
  paused: "Pause",
  suspended: "Suspend",
  rejected: "Reject",
};

/** These take the pro off jobs, so they need a reason and a confirm. */
const NEEDS_REASON: ProStatus[] = ["rejected", "paused", "suspended"];

const TRADE_LABEL: Record<string, string> = {
  plumbing: "Plumbing",
  electrical: "Electrical",
  carpentry: "Carpentry",
  furniture_assembly: "Furniture assembly",
  waterproofing: "Waterproofing",
};

const SERVER_ERRORS: Record<string, string> = {
  status_change_not_allowed:
    "That change is not allowed from the current status. Refresh and try again.",
  reason_required: "Write a reason (at least 3 characters) first.",
  pro_has_live_job:
    "This pro is on a live job. Let it finish or reassign it first.",
  note_too_long: "Keep the note under 500 characters.",
  not_found: "Pro not found, or this account is not staff.",
};

type Filter = "review" | "active" | "off" | "rejected" | "all";

const FILTERS: { key: Filter; label: string; match: (s: ProStatus) => boolean }[] = [
  { key: "review", label: "To review", match: (s) => s === "applied" || s === "verifying" || s === "training" },
  { key: "active", label: "Active", match: (s) => s === "active" },
  { key: "off", label: "Paused / suspended", match: (s) => s === "paused" || s === "suspended" },
  { key: "rejected", label: "Rejected", match: (s) => s === "rejected" },
  { key: "all", label: "All", match: () => true },
];

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function ProsAdmin() {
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
          <span className="font-semibold">Pros</span>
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
            Add apps/admin/.env.local with the project URL and publishable
            key, then restart.
          </Notice>
        ) : !ready ? (
          <p className="text-[#5E6A7E]">Loading…</p>
        ) : !session ? (
          <SignIn />
        ) : !isStaff(session.user.app_metadata) ? (
          <Notice title="This account is not staff">
            Only staff accounts can review pros.
          </Notice>
        ) : (
          <ProList />
        )}
      </main>
    </div>
  );
}

function ProList() {
  const supabase = getSupabase()!;
  const [rows, setRows] = useState<ProRow[] | null>(null);
  const [filter, setFilter] = useState<Filter>("review");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      supabase.rpc("staff_pros").then(({ data, error: err }) => {
        if (err) {
          setError(err.message);
          return;
        }
        setError(null);
        setRows(data as ProRow[]);
      }),
    [supabase],
  );

  useEffect(() => {
    load();
  }, [load]);

  const counts = Object.fromEntries(
    FILTERS.map((f) => [f.key, rows?.filter((r) => f.match(r.status)).length ?? 0]),
  ) as Record<Filter, number>;
  const match = FILTERS.find((f) => f.key === filter)!.match;
  const shown = rows?.filter((r) => match(r.status)) ?? [];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">Pros</h1>
        {counts.review ? (
          <span className="rounded-full bg-[#FFF3D6] px-3 py-1 text-sm font-bold text-[#8A6100]">
            {counts.review} to review
          </span>
        ) : null}
        <button
          type="button"
          onClick={() => load()}
          className="ml-auto rounded-full border border-[#E3E8EF] bg-white px-4 py-1.5 text-sm font-medium hover:bg-[#EEF2F8]"
        >
          Refresh
        </button>
      </div>
      <p className="text-sm text-[#5E6A7E]">
        Call the applicant, check their ID and skills, then approve. Only
        active pros can go online and get job offers.
      </p>
      <div className="flex flex-wrap gap-2" role="tablist">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${filter === f.key ? "bg-[#1D3B6F] text-white" : "border border-[#E3E8EF] bg-white hover:bg-[#EEF2F8]"}`}
          >
            {f.label} ({counts[f.key]})
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : shown.length === 0 ? (
        <div className="rounded-3xl border border-[#E3E8EF] bg-white p-8 text-center text-[#5E6A7E]">
          Nothing here.
        </div>
      ) : (
        shown.map((r) => <ProCard key={r.id} row={r} onChanged={load} />)
      )}
    </div>
  );
}

function ProCard({
  row,
  onChanged,
}: {
  row: ProRow;
  onChanged: () => PromiseLike<void>;
}) {
  const supabase = getSupabase()!;
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(to: ProStatus) {
    const needsReason = NEEDS_REASON.includes(to);
    if (needsReason && note.trim().length < 3) {
      setError(SERVER_ERRORS.reason_required);
      return;
    }
    if (
      needsReason &&
      !window.confirm(`${ACTION_LABEL[to]} ${row.full_name}? They will go offline.`)
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc("staff_set_pro_status", {
      p_id: row.id,
      p_status: to,
      p_note: note.trim() || null,
    });
    setBusy(false);
    if (err) {
      setError(SERVER_ERRORS[err.message] ?? err.message);
      return;
    }
    setNote("");
    await onChanged();
  }

  return (
    <article className="rounded-3xl border border-[#E3E8EF] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${STATUS_STYLE[row.status]}`}
        >
          {STATUS_LABEL[row.status]}
        </span>
        <span className="text-lg font-bold">{row.full_name}</span>
        {row.phone ? (
          <a
            href={`tel:${row.phone}`}
            className="font-semibold text-[#1D3B6F] underline"
          >
            {row.phone}
          </a>
        ) : (
          <span className="text-sm text-[#5E6A7E]">No phone</span>
        )}
        <span className="ml-auto text-sm text-[#5E6A7E]">
          Applied {when(row.created_at)}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {row.trades.map((t) => (
          <span
            key={t}
            className="rounded-full bg-[#EEF2F8] px-3 py-1 text-sm font-medium"
          >
            {TRADE_LABEL[t] ?? t}
          </span>
        ))}
      </div>

      <p className="mt-3 text-sm text-[#5E6A7E]">
        Level {row.level} · {row.jobs_done} jobs done
        {row.status === "active" ? (row.is_online ? " · online now" : " · offline") : ""}
        {row.live_job ? " · on a live job" : ""}
      </p>
      {row.last_note ? (
        <p className="mt-2 rounded-2xl bg-[#F5F7FB] p-3 text-sm">
          <b>Last note</b>
          {row.last_changed_at ? ` (${when(row.last_changed_at)})` : ""}:{" "}
          {row.last_note}
        </p>
      ) : null}

      <div className="mt-4 flex flex-col gap-3">
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          rows={2}
          placeholder="Note for the team, e.g. ID checked on call (required to reject, pause or suspend)"
          className="rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm outline-none focus:border-[#1D3B6F]"
        />
        <div className="flex flex-wrap gap-2">
          {NEXT[row.status].map((to) => (
            <button
              key={to}
              type="button"
              disabled={busy}
              onClick={() => change(to)}
              className={`rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-40 ${
                to === "active"
                  ? "bg-[#1B7A43] text-white hover:bg-[#145C32]"
                  : NEEDS_REASON.includes(to)
                    ? "border border-[#B3261E] text-[#B3261E] hover:bg-[#FBE4E2]"
                    : "border border-[#E3E8EF] hover:bg-[#EEF2F8]"
              }`}
            >
              {ACTION_LABEL[to]}
            </button>
          ))}
        </div>
      </div>
      {error ? <p className="mt-2 text-sm text-[#B3261E]">{error}</p> : null}
    </article>
  );
}
