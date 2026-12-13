"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { getSupabase, isStaff } from "../../lib/supabase";
import { Notice, SignIn } from "../services/ServicesAdmin";

interface JobRow {
  job_id: string;
  case_id: string;
  job_status: string;
  trade: string;
  visit_no: number;
  next_visit_start: string | null;
  late: boolean;
  pending_extension: boolean;
  done_note: string | null;
  left_note: string | null;
  address: string;
  customer_name: string | null;
  customer_phone: string | null;
  pro_name: string | null;
  pro_phone: string | null;
  pro_no_shows: number | null;
}

const STATUS_LABEL: Record<string, string> = {
  requested: "Finding a new expert",
  accepted: "Next visit booked",
  en_route: "Expert on the way",
  arrived: "Expert arrived",
  started: "Working",
};

/** Same slot start hours as the apps (IST). */
const SLOT_HOURS = [8, 10, 12, 14, 16, 18];

const SERVER_ERRORS: Record<string, string> = {
  reason_required: "Write a reason (at least 3 characters) first.",
  invalid_step:
    "This job can no longer be handed over (it is not waiting for its next visit). Refresh.",
  invalid_slot: "Pick a valid slot.",
  slot_unavailable: "That slot is too soon or too far ahead.",
  not_found: "Job not found, or this account is not staff.",
};

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function slotFromLocal(date: string, hour: number): string {
  return `${date}T${String(hour).padStart(2, "0")}:00:00+05:30`;
}

function tomorrowIst(): string {
  const ist = new Date(Date.now() + 5.5 * 3600 * 1000 + 24 * 3600 * 1000);
  return ist.toISOString().slice(0, 10);
}

export function MultiDayAdmin() {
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
          <span className="font-semibold">Multi-day jobs</span>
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
            Only staff accounts can see multi-day jobs.
          </Notice>
        ) : (
          <JobList />
        )}
      </main>
    </div>
  );
}

function JobList() {
  const supabase = getSupabase()!;
  const [rows, setRows] = useState<JobRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      supabase.rpc("staff_multi_day_jobs").then(({ data, error: err }) => {
        if (err) {
          setError(err.message);
          return;
        }
        setError(null);
        setRows(data as JobRow[]);
      }),
    [supabase],
  );

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const late = rows?.filter((r) => r.late).length ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">Multi-day jobs</h1>
        {late ? (
          <span className="rounded-full bg-[#FBE4E2] px-3 py-1 text-sm font-bold text-[#B3261E]">
            {late} late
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
        Jobs that run over more than one day. A visit is late when the expert
        has not left 30 minutes after its slot started: call the expert, and if
        they cannot come, hand the job to another expert.
      </p>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : rows.length === 0 ? (
        <div className="rounded-3xl border border-[#E3E8EF] bg-white p-8 text-center text-[#5E6A7E]">
          No multi-day jobs right now.
        </div>
      ) : (
        rows.map((r) => <JobCard key={r.job_id} row={r} onChanged={load} />)
      )}
    </div>
  );
}

function JobCard({
  row,
  onChanged,
}: {
  row: JobRow;
  onChanged: () => PromiseLike<void>;
}) {
  const supabase = getSupabase()!;
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(tomorrowIst());
  const [hour, setHour] = useState(10);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canReassign = row.job_status === "accepted" && row.visit_no > 1;

  async function reassign() {
    if (note.trim().length < 3) {
      setError(SERVER_ERRORS.reason_required);
      return;
    }
    if (
      !window.confirm(
        `Take this job from ${row.pro_name ?? "the expert"} and offer it to other experts?`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc("staff_reassign_job", {
      p_job_id: row.job_id,
      p_slot_start: slotFromLocal(date, hour),
      p_note: note.trim(),
    });
    setBusy(false);
    if (err) {
      setError(SERVER_ERRORS[err.message] ?? err.message);
      return;
    }
    setOpen(false);
    setNote("");
    await onChanged();
  }

  return (
    <article
      className={`rounded-3xl border bg-white p-6 shadow-sm ${row.late ? "border-2 border-[#B3261E]" : "border-[#E3E8EF]"}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        {row.late ? (
          <span className="rounded-full bg-[#FBE4E2] px-3 py-1 text-xs font-bold uppercase text-[#B3261E]">
            Late
          </span>
        ) : null}
        {row.pending_extension ? (
          <span className="rounded-full bg-[#FFF3D6] px-3 py-1 text-xs font-bold uppercase text-[#8A6100]">
            Waiting for customer
          </span>
        ) : null}
        <span className="text-lg font-bold">
          Day {row.visit_no} · {STATUS_LABEL[row.job_status] ?? row.job_status}
        </span>
        {row.next_visit_start ? (
          <span className="ml-auto text-sm text-[#5E6A7E]">
            Visit at {when(row.next_visit_start)}
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-[#5E6A7E]">{row.address}</p>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <p>
          <b>Customer:</b> {row.customer_name ?? "Unknown"}{" "}
          {row.customer_phone ? (
            <a href={`tel:${row.customer_phone}`} className="font-semibold text-[#1D3B6F] underline">
              {row.customer_phone}
            </a>
          ) : null}
        </p>
        <p>
          <b>Expert:</b> {row.pro_name ?? "Not assigned yet"}{" "}
          {row.pro_phone ? (
            <a href={`tel:${row.pro_phone}`} className="font-semibold text-[#1D3B6F] underline">
              {row.pro_phone}
            </a>
          ) : null}
          {row.pro_no_shows ? ` · ${row.pro_no_shows} no-show(s)` : ""}
        </p>
      </div>
      {row.done_note || row.left_note ? (
        <div className="mt-3 rounded-2xl bg-[#F5F7FB] p-3 text-sm">
          {row.done_note ? (
            <p>
              <b>Done so far:</b> {row.done_note}
            </p>
          ) : null}
          {row.left_note ? (
            <p className="mt-1">
              <b>Left to do:</b> {row.left_note}
            </p>
          ) : null}
        </div>
      ) : null}

      {canReassign && !open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 rounded-full border border-[#B3261E] px-5 py-2.5 text-sm font-semibold text-[#B3261E] hover:bg-[#FBE4E2]"
        >
          Hand to another expert
        </button>
      ) : null}
      {open ? (
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-2">
              New visit
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="rounded-xl border border-[#E3E8EF] px-3 py-1.5"
              />
            </label>
            <select
              value={hour}
              onChange={(e) => setHour(Number(e.target.value))}
              className="rounded-xl border border-[#E3E8EF] px-3 py-1.5"
              aria-label="Slot"
            >
              {SLOT_HOURS.map((h) => (
                <option key={h} value={h}>
                  {h}:00 – {h + 2}:00
                </option>
              ))}
            </select>
          </div>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="Reason, e.g. Expert did not come and is not answering"
            className="rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm outline-none focus:border-[#1D3B6F]"
          />
          <p className="text-xs text-[#5E6A7E]">
            If the visit is already late, the current expert gets a no-show
            strike. Tell the customer the new time.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={reassign}
              className="rounded-full bg-[#B3261E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8E1E18] disabled:opacity-40"
            >
              Hand over
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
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
