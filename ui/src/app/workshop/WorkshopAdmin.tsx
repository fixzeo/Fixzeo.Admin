"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { getSupabase, isStaff } from "../../lib/supabase";
import { Notice, SignIn } from "../services/ServicesAdmin";

interface OrderRow {
  id: string;
  case_id: string;
  status: string;
  declared_value_paise: number;
  due_at: string | null;
  created_at: string;
  updated_at: string;
  overdue: boolean;
  title: string | null;
  shop_name: string;
  shop_phone: string;
  pro_name: string | null;
  pro_phone: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  last_stage_at: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  proposed: "Waiting for the customer",
  approved: "Waiting for pickup",
  picked_up: "Picked up",
  at_shop: "At the shop",
  diagnosed: "Fault found",
  repairing: "Being repaired",
  ready: "Ready to bring back",
  delivered: "Delivered",
  cancelled: "Ended by staff",
  declined: "Declined by customer",
};

const SERVER_ERRORS: Record<string, string> = {
  not_found: "Not found, or this account is not staff. Refresh.",
  invalid_step: "This order can no longer be ended. Refresh.",
  invalid_note: "Write a note of 1 to 500 characters first.",
};

const CLOSED = ["delivered", "cancelled", "declined"];

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function rupees(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

export function WorkshopAdmin() {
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
          <span className="font-semibold">Workshop orders</span>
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
            Add ui/.env.local with the project URL and publishable key, then
            restart.
          </Notice>
        ) : !ready ? (
          <p className="text-[#5E6A7E]">Loading…</p>
        ) : !session ? (
          <SignIn />
        ) : !isStaff(session.user.app_metadata) ? (
          <Notice title="This account is not staff">
            Only staff accounts can see workshop orders.
          </Notice>
        ) : (
          <Orders />
        )}
      </main>
    </div>
  );
}

function Orders() {
  const supabase = getSupabase()!;
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(
    () =>
      supabase
        .rpc("staff_workshop_orders", { p_status: null })
        .then(({ data, error: err }) => {
          if (err) {
            setError(err.message);
            return;
          }
          setError(null);
          setOrders(data as OrderRow[]);
        }),
    [supabase],
  );

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const visible =
    orders?.filter((o) => showAll || !CLOSED.includes(o.status)) ?? null;
  const late = orders?.filter((o) => o.overdue).length ?? 0;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">Workshop orders</h1>
        {late ? (
          <span className="rounded-full bg-[#FBE4E2] px-3 py-1 text-sm font-bold text-[#B3261E]">
            {late} late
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
          <button
            type="button"
            onClick={() => load()}
            className="rounded-full border border-[#E3E8EF] bg-white px-4 py-1.5 text-sm font-medium hover:bg-[#EEF2F8]"
          >
            Refresh
          </button>
        </div>
      </div>
      <p className="text-sm text-[#5E6A7E]">
        Appliances taken to a partner shop. An order is late when it is past the
        date the expert promised. Call the shop and the expert; end an order
        only when it cannot be finished (a note is needed).
      </p>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {visible === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl border border-[#E3E8EF] bg-white p-8 text-center text-[#5E6A7E]">
          {showAll ? "No workshop orders yet." : "No open workshop orders."}
        </div>
      ) : (
        visible.map((o) => <OrderCard key={o.id} order={o} onChanged={load} />)
      )}
    </section>
  );
}

function OrderCard({
  order,
  onChanged,
}: {
  order: OrderRow;
  onChanged: () => PromiseLike<void>;
}) {
  const supabase = getSupabase()!;
  const [ending, setEnding] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = !CLOSED.includes(order.status);

  async function end() {
    const text = note.trim();
    if (text.length < 1 || text.length > 500) {
      setError(SERVER_ERRORS.invalid_note);
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc("staff_cancel_workshop", {
      p_order_id: order.id,
      p_note: text,
    });
    setBusy(false);
    if (err) {
      setError(SERVER_ERRORS[err.message] ?? err.message);
      return;
    }
    setEnding(false);
    setNote("");
    await onChanged();
  }

  return (
    <article className="rounded-3xl border border-[#E3E8EF] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${order.status === "delivered" ? "bg-[#E1F3E8] text-[#1B7A43]" : open ? "bg-[#E8EEF8] text-[#1D3B6F]" : "bg-[#EEF2F8] text-[#5E6A7E]"}`}
        >
          {STATUS_LABEL[order.status] ?? order.status}
        </span>
        {order.overdue ? (
          <span className="rounded-full bg-[#FBE4E2] px-3 py-1 text-xs font-bold uppercase text-[#B3261E]">
            Late
          </span>
        ) : null}
        <span className="text-lg font-bold">{order.title ?? "Appliances"}</span>
        <span className="ml-auto text-sm text-[#5E6A7E]">
          Updated {when(order.updated_at)}
        </span>
      </div>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <p>
          <b>Shop:</b> {order.shop_name} · {order.shop_phone}
        </p>
        <p>
          <b>Expert:</b> {order.pro_name ?? "Unknown"} · {order.pro_phone ?? ""}
        </p>
        <p>
          <b>Customer:</b> {order.customer_name ?? "Unknown"} ·{" "}
          {order.customer_phone ?? ""}
        </p>
        <p>
          <b>Declared value:</b> {rupees(order.declared_value_paise)}
        </p>
        <p>
          <b>Promised by:</b> {order.due_at ? when(order.due_at) : "Not yet approved"}
        </p>
        <p>
          <b>Last step:</b>{" "}
          {order.last_stage_at ? when(order.last_stage_at) : "None yet"}
        </p>
      </div>
      {open ? (
        <div className="mt-4">
          {ending ? (
            <div className="flex flex-col gap-3">
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                rows={2}
                placeholder="Why this order is ended"
                className="w-full rounded-2xl border border-[#E3E8EF] p-3 text-sm"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void end()}
                  className="rounded-full bg-[#B3261E] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  End this order
                </button>
                <button
                  type="button"
                  onClick={() => setEnding(false)}
                  className="rounded-full border border-[#E3E8EF] px-5 py-2 text-sm font-medium"
                >
                  Keep it
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEnding(true)}
              className="rounded-full border border-[#E3E8EF] px-5 py-2 text-sm font-medium hover:bg-[#EEF2F8]"
            >
              End this order
            </button>
          )}
          {error ? <p className="mt-2 text-sm text-[#B3261E]">{error}</p> : null}
        </div>
      ) : null}
    </article>
  );
}
