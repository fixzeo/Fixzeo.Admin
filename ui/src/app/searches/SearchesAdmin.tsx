"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { getSupabase, isStaff } from "../../lib/supabase";
import { Notice, SignIn } from "../services/ServicesAdmin";

interface SearchRow {
  case_id: string;
  trade: string;
  title: string;
  search_started_at: string;
  pros_alerted: number;
  address: string;
  customer_name: string | null;
  customer_phone: string | null;
}

const TRADE_LABEL: Record<string, string> = {
  plumbing: "Plumbing",
  electrical: "Electrical",
  carpentry: "Carpentry",
  furniture_assembly: "Furniture assembly",
  waterproofing: "Waterproofing",
  appliances: "Home appliances",
};

function minutesSince(iso: string): number {
  return Math.round((Date.now() - Date.parse(iso)) / 60000);
}

export function SearchesAdmin() {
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
          <span className="font-semibold">Failed searches</span>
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
            Only staff accounts can see failed searches.
          </Notice>
        ) : (
          <SearchList />
        )}
      </main>
    </div>
  );
}

function SearchList() {
  const supabase = getSupabase()!;
  const [rows, setRows] = useState<SearchRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      supabase.rpc("staff_unmatched_searches").then(({ data, error: err }) => {
        if (err) {
          setError(err.message);
          return;
        }
        setError(null);
        setRows(data as SearchRow[]);
      }),
    [supabase],
  );

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">Failed searches</h1>
        {rows?.length ? (
          <span className="rounded-full bg-[#FBE4E2] px-3 py-1 text-sm font-bold text-[#B3261E]">
            {rows.length} waiting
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
        &quot;Book now&quot; requests where no expert accepted within 5 minutes. The
        customer was offered a time slot or another search. Call an expert
        who could go, or call the customer to help them pick a time.
      </p>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : rows.length === 0 ? (
        <div className="rounded-3xl border border-[#E3E8EF] bg-white p-8 text-center text-[#5E6A7E]">
          No failed searches right now.
        </div>
      ) : (
        rows.map((r) => (
          <article
            key={r.case_id}
            className="rounded-3xl border-2 border-[#B3261E] bg-white p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-[#EEF2F8] px-3 py-1 text-sm font-medium">
                {TRADE_LABEL[r.trade] ?? r.trade}
              </span>
              <span className="text-lg font-bold">{r.title}</span>
              <span className="ml-auto text-sm text-[#5E6A7E]">
                Searching {minutesSince(r.search_started_at)} min · {r.pros_alerted} expert(s) alerted
              </span>
            </div>
            <p className="mt-2 text-sm text-[#5E6A7E]">{r.address}</p>
            <p className="mt-2 text-sm">
              <b>Customer:</b> {r.customer_name ?? "Unknown"}{" "}
              {r.customer_phone ? (
                <a href={`tel:${r.customer_phone}`} className="font-semibold text-[#1D3B6F] underline">
                  {r.customer_phone}
                </a>
              ) : null}
            </p>
          </article>
        ))
      )}
    </div>
  );
}
