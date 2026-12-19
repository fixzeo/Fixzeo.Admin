"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { getSupabase, isStaff } from "../../lib/supabase";

type Trade =
  | "electrical"
  | "plumbing"
  | "carpentry"
  | "furniture_assembly"
  | "waterproofing"
  | "appliances"
  | "cleaning";

interface Category {
  id: string;
  code: string;
  trade: Trade;
  name_en: string;
  sort_order: number;
  is_active: boolean;
}

interface Service {
  id: string;
  code: string;
  trade: Trade;
  job_type: string;
  name_en: string;
  category_id: string | null;
  sort_order: number;
  is_active: boolean;
  prices: { city_tier: number; price_paise: number }[];
}

const TRADE_ORDER: Trade[] = [
  "electrical",
  "plumbing",
  "carpentry",
  "furniture_assembly",
  "waterproofing",
  "appliances",
  "cleaning",
];
const TRADE_NAMES: Record<Trade, string> = {
  electrical: "Electrician",
  plumbing: "Plumber",
  carpentry: "Carpenter",
  furniture_assembly: "Furniture assembly",
  waterproofing: "Leaks & damp",
  appliances: "Home appliances",
  cleaning: "Cleaning",
};
const KIND: Record<string, { label: string; className: string }> = {
  quick_fix: { label: "Direct book", className: "bg-[#E7EEF9] text-[#1D3B6F]" },
  after_inspection: {
    label: "After inspection",
    className: "bg-[#E9EDF3] text-[#13294B]",
  },
  diagnose_and_fix: {
    label: "Inspection visit",
    className: "bg-[#FFF3D6] text-[#8A6100]",
  },
};

const rupees = (paise: number | undefined) =>
  paise === undefined ? "–" : `₹${(paise / 100).toLocaleString("en-IN")}`;

export function ServicesAdmin() {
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
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#1D3B6F] text-lg font-black text-white">
              F
            </span>
            <span className="text-lg font-extrabold tracking-tight">
              Fixzeo Ops
            </span>
          </Link>
          <span className="text-[#A6B0C0]">/</span>
          <span className="font-semibold">Services</span>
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

      <main className="mx-auto max-w-6xl px-6 py-8">
        {!supabase ? (
          <Notice title="Connect the dashboard to Supabase">
            Create{" "}
            <code className="rounded bg-[#EEF1F6] px-1">
              ui/.env.local
            </code>{" "}
            with{" "}
            <code className="rounded bg-[#EEF1F6] px-1">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            and{" "}
            <code className="rounded bg-[#EEF1F6] px-1">
              NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
            </code>{" "}
            (the same values the apps use), then restart{" "}
            <code className="rounded bg-[#EEF1F6] px-1">npm run dev</code>.
          </Notice>
        ) : !ready ? (
          <p className="text-[#5E6A7E]">Loading…</p>
        ) : !session ? (
          <SignIn />
        ) : !isStaff(session.user.app_metadata) ? (
          <Notice title="This account is not staff">
            Signed in as{" "}
            <b>
              {session.user.phone ? `+${session.user.phone}` : session.user.id}
            </b>
            . Give it the admin role in Supabase (SQL editor), then sign out and
            in again:
            <pre className="mt-3 overflow-x-auto rounded-xl bg-[#13294B] p-4 text-sm text-white">
              {`update auth.users\n   set raw_app_meta_data = raw_app_meta_data || '{"roles":["admin"]}'\n where phone = '${session.user.phone ?? "91XXXXXXXXXX"}';`}
            </pre>
          </Notice>
        ) : (
          <Catalogue />
        )}
      </main>
    </div>
  );
}

export function Notice({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-xl rounded-3xl border border-[#E3E8EF] bg-white p-8 shadow-sm">
      <h1 className="mb-3 text-xl font-bold">{title}</h1>
      <div className="leading-relaxed text-[#4E5A6E]">{children}</div>
    </div>
  );
}

export function SignIn() {
  const supabase = getSupabase()!;
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const full = `+91${phone.replace(/\D/g, "").slice(-10)}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: err } = sent
      ? await supabase.auth.verifyOtp({
          phone: full,
          token: code.trim(),
          type: "sms",
        })
      : await supabase.auth.signInWithOtp({
          phone: full,
          options: { channel: "sms", shouldCreateUser: false },
        });
    setBusy(false);
    if (err) setError(err.message);
    else if (!sent) setSent(true);
  };

  return (
    <form
      onSubmit={submit}
      className="mx-auto flex max-w-sm flex-col gap-4 rounded-3xl border border-[#E3E8EF] bg-white p-8 shadow-sm"
    >
      <div>
        <h1 className="text-2xl font-bold">Staff sign in</h1>
        <p className="mt-1 text-sm text-[#5E6A7E]">
          Use the phone number of a staff account.
        </p>
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Phone number
        <div className="flex items-center rounded-xl border border-[#E3E8EF] focus-within:border-[#1D3B6F]">
          <span className="pl-3 text-[#5E6A7E]">+91</span>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={sent}
            inputMode="numeric"
            autoComplete="tel-national"
            className="w-full rounded-xl px-2 py-2.5 outline-none"
            placeholder="98765 43210"
          />
        </div>
      </label>
      {sent ? (
        <label className="flex flex-col gap-1 text-sm font-medium">
          6-digit code
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            inputMode="numeric"
            autoComplete="one-time-code"
            className="rounded-xl border border-[#E3E8EF] px-3 py-2.5 tracking-[0.4em] outline-none focus:border-[#1D3B6F]"
          />
        </label>
      ) : null}
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      <button
        type="submit"
        disabled={
          busy ||
          phone.replace(/\D/g, "").length < 10 ||
          (sent && code.trim().length < 6)
        }
        className="rounded-full bg-[#1D3B6F] py-3 font-semibold text-white transition hover:bg-[#13294B] disabled:opacity-40"
      >
        {busy ? "Please wait…" : sent ? "Verify and continue" : "Send code"}
      </button>
    </form>
  );
}

function Catalogue() {
  const supabase = getSupabase()!;
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trade, setTrade] = useState<Trade>("electrical");
  const [query, setQuery] = useState("");
  const [show, setShow] = useState<"all" | "visible" | "hidden">("all");
  const [pending, setPending] = useState<Set<string>>(new Set());

  const load = useCallback(
    () =>
      Promise.all([
        supabase
          .from("service_categories")
          .select("id, code, trade, name_en, sort_order, is_active")
          .order("sort_order"),
        supabase
          .from("services")
          .select(
            "id, code, trade, job_type, name_en, category_id, sort_order, is_active, prices:rate_card(city_tier, price_paise)",
          )
          .order("sort_order"),
      ]).then(([c, s]) => {
        setLoading(false);
        if (c.error || s.error) {
          setError((c.error ?? s.error)!.message);
          return;
        }
        setError(null);
        setCategories(c.data as Category[]);
        setServices(s.data as Service[]);
      }),
    [supabase],
  );

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (
    kind: "service" | "category",
    id: string,
    active: boolean,
  ) => {
    const set = kind === "service" ? setServices : setCategories;
    // Optimistic: flip now, undo if the database refuses.
    (
      set as React.Dispatch<
        React.SetStateAction<{ id: string; is_active: boolean }[]>
      >
    )((list) =>
      list.map((x) => (x.id === id ? { ...x, is_active: active } : x)),
    );
    setPending((p) => new Set(p).add(id));
    const { error: err } =
      kind === "service"
        ? await supabase.rpc("admin_set_service_active", {
            p_service_id: id,
            p_active: active,
          })
        : await supabase.rpc("admin_set_category_active", {
            p_category_id: id,
            p_active: active,
          });
    setPending((p) => {
      const next = new Set(p);
      next.delete(id);
      return next;
    });
    if (err) {
      (
        set as React.Dispatch<
          React.SetStateAction<{ id: string; is_active: boolean }[]>
        >
      )((list) =>
        list.map((x) => (x.id === id ? { ...x, is_active: !active } : x)),
      );
      setError(err.message);
    }
  };

  const catById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );
  const visible = useCallback(
    (s: Service) =>
      s.is_active &&
      (!s.category_id || catById.get(s.category_id)?.is_active !== false),
    [catById],
  );

  const trades = TRADE_ORDER.filter((t) => services.some((s) => s.trade === t));
  const stats = (t: Trade) => {
    const list = services.filter((s) => s.trade === t);
    return { on: list.filter(visible).length, all: list.length };
  };

  const q = query.trim().toLowerCase();
  const inTrade = services.filter((s) => s.trade === trade);
  const groups = [
    ...categories
      .filter((c) => c.trade === trade)
      .map((c) => ({
        category: c as Category | null,
        key: c.id,
        title: c.name_en,
      })),
    {
      category: null,
      key: "older",
      title: "Older services (before the WorkLife catalogue)",
    },
  ]
    .map((g) => ({
      ...g,
      all: inTrade.filter((s) =>
        g.category ? s.category_id === g.category.id : !s.category_id,
      ),
    }))
    .map((g) => ({
      ...g,
      rows: g.all.filter(
        (s) =>
          (!q || s.name_en.toLowerCase().includes(q) || s.code.includes(q)) &&
          (show === "all" || (show === "visible" ? visible(s) : !visible(s))),
      ),
    }))
    .filter((g) => g.rows.length > 0);

  if (loading && !services.length && !error)
    return <p className="text-[#5E6A7E]">Loading the catalogue…</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Services</h1>
          <p className="mt-1 max-w-2xl text-[#5E6A7E]">
            Switch a service or a whole group off to hide it from the customer
            app; switch it on to show it again. Changes are live at once (the
            app picks them up on its next refresh). Prices are labour only, per
            city tier.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            load();
          }}
          className="rounded-full border border-[#E3E8EF] bg-white px-4 py-2 text-sm font-medium hover:bg-[#EEF2F8]"
        >
          Refresh
        </button>
      </div>

      {error ? (
        <div className="flex items-start justify-between gap-4 rounded-2xl border border-[#F3B8B3] bg-[#FBE7E5] px-4 py-3 text-sm text-[#8C2A22]">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="font-semibold"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {trades.map((t) => {
          const st = stats(t);
          const active = t === trade;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTrade(t)}
              className={`rounded-2xl border p-4 text-left transition ${active ? "border-[#1D3B6F] bg-[#1D3B6F] text-white shadow-md" : "border-[#E3E8EF] bg-white hover:border-[#A9C2EE]"}`}
            >
              <div className="font-bold">{TRADE_NAMES[t]}</div>
              <div
                className={`mt-1 text-sm ${active ? "text-white/85" : "text-[#5E6A7E]"}`}
              >
                {st.on} of {st.all} shown
              </div>
              <div
                className={`mt-3 h-1.5 overflow-hidden rounded-full ${active ? "bg-white/30" : "bg-[#EEF1F6]"}`}
              >
                <div
                  className={`h-full rounded-full ${active ? "bg-white" : "bg-[#1D3B6F]"}`}
                  style={{ width: `${st.all ? (st.on / st.all) * 100 : 0}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search services"
          className="min-w-64 flex-1 rounded-full border border-[#E3E8EF] bg-white px-5 py-2.5 outline-none focus:border-[#1D3B6F]"
        />
        <div className="flex rounded-full border border-[#E3E8EF] bg-white p-1">
          {(["all", "visible", "hidden"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setShow(k)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium capitalize ${show === k ? "bg-[#13294B] text-white" : "text-[#4E5A6E]"}`}
            >
              {k === "visible" ? "Shown" : k}
            </button>
          ))}
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="py-10 text-center text-[#5E6A7E]">No services match.</p>
      ) : null}

      {groups.map((g) => {
        const on = g.category ? g.category.is_active : true;
        const shown = g.all.filter(visible).length;
        return (
          <section
            key={g.key}
            className="overflow-hidden rounded-3xl border border-[#E3E8EF] bg-white shadow-sm"
          >
            <div
              className={`flex items-center gap-4 border-b border-[#E9EDF3] px-6 py-4 ${on ? "" : "bg-[#F7F9FC]"}`}
            >
              <div className="flex-1">
                <h2 className="text-lg font-bold">{g.title}</h2>
                <p className="text-sm text-[#5E6A7E]">
                  {g.category
                    ? on
                      ? `${shown} of ${g.all.length} shown in the app`
                      : "Whole group hidden from the app"
                    : "Not part of the catalogue; switched off by default"}
                </p>
              </div>
              {g.category ? (
                <Switch
                  label={`Show group ${g.title}`}
                  on={on}
                  busy={pending.has(g.category.id)}
                  onChange={(v) => toggle("category", g.category!.id, v)}
                />
              ) : null}
            </div>
            <ul className="divide-y divide-[#EEF1F6]">
              {g.rows.map((s) => {
                const price = (tier: number) =>
                  s.prices.find((p) => p.city_tier === tier)?.price_paise;
                const kind = KIND[s.job_type] ?? {
                  label: s.job_type,
                  className: "bg-[#EEF1F6] text-[#4E5A6E]",
                };
                return (
                  <li
                    key={s.id}
                    className={`flex flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3 ${on ? "" : "opacity-50"}`}
                  >
                    <div className="min-w-56 flex-1">
                      <div
                        className={`font-medium ${s.is_active ? "" : "text-[#7C8799] line-through decoration-[#1D3B6F]/40"}`}
                      >
                        {s.name_en}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${kind.className}`}
                        >
                          {kind.label}
                        </span>
                        <code className="text-xs text-[#7C8799]">{s.code}</code>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-4 text-right text-sm tabular-nums">
                      {[1, 2, 3].map((tier) => (
                        <div key={tier} className="w-16">
                          <div className="text-[10px] font-semibold uppercase tracking-wide text-[#97A1B2]">
                            Tier {tier}
                          </div>
                          <div className="font-semibold">
                            {rupees(price(tier))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <Switch
                      label={`Show ${s.name_en}`}
                      on={s.is_active}
                      busy={pending.has(s.id)}
                      onChange={(v) => toggle("service", s.id, v)}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Switch({
  on,
  busy,
  label,
  onChange,
}: {
  on: boolean;
  busy: boolean;
  label: string;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={busy}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-[#1D3B6F]" : "bg-[#CBD3DF]"} ${busy ? "opacity-60" : ""}`}
    >
      <span
        className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`}
      />
    </button>
  );
}
