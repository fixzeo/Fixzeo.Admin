"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { getSupabase, isStaff } from "../../lib/supabase";
import { Notice, SignIn } from "../services/ServicesAdmin";

type ShopStatus = "applied" | "verifying" | "active" | "paused" | "rejected";

interface ShopRow {
  id: string;
  name: string;
  address: string;
  pincode: string;
  lat: number;
  lng: number;
  phone: string;
  hours: string | null;
  abilities: string[];
  status: ShopStatus;
  owner_name: string | null;
  licence_note: string | null;
  owner_id_last4: string | null;
  deposit_paise: number;
  visited_at: string | null;
  note: string | null;
  created_at: string;
}

const STATUS_LABEL: Record<string, string> = {
  applied: "Applied",
  verifying: "Verifying",
  active: "Active",
  paused: "Paused",
  rejected: "Rejected",
};

const ABILITY_LABEL: Record<string, string> = {
  parts: "Parts counter",
  workshop: "Workshop",
};

const FILTERS = [
  ["all", "All"],
  ["pending", "Applied or verifying"],
  ["active", "Active"],
  ["paused", "Paused"],
] as const;
type Filter = (typeof FILTERS)[number][0];

const NEEDS_CHECKS =
  "Needs a visit, a licence note, an owner ID and a deposit before going active.";
const BAD_SHOP =
  "Check the shop details: name, address, 6-digit pincode, 10-digit phone, a map pin and at least one ability.";

const SERVER_ERRORS: Record<string, string> = {
  not_found: "Not found, or this account is not staff. Refresh.",
  invalid_step: "This shop can no longer be changed that way. Refresh.",
  invalid_shop: BAD_SHOP,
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

export function ShopsAdmin() {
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
          <span className="font-semibold">Partner shops</span>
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
            Only staff accounts can manage partner shops.
          </Notice>
        ) : (
          <Shops />
        )}
      </main>
    </div>
  );
}

function Shops() {
  const supabase = getSupabase()!;
  const [shops, setShops] = useState<ShopRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [adding, setAdding] = useState(false);

  const load = useCallback(
    () =>
      supabase
        .rpc("staff_shops", { p_status: null })
        .then(({ data, error }) => {
          if (error) {
            setLoadError(error.message);
            return;
          }
          setLoadError(null);
          setShops(data as ShopRow[]);
        }),
    [supabase],
  );

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const visible =
    shops?.filter((s) =>
      filter === "all"
        ? true
        : filter === "pending"
          ? s.status === "applied" || s.status === "verifying"
          : s.status === filter,
    ) ?? null;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">Partner shops</h1>
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={() => load()}
            className="rounded-full border border-[#E3E8EF] bg-white px-4 py-1.5 text-sm font-medium hover:bg-[#EEF2F8]"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setAdding(true)}
            disabled={adding}
            className="rounded-full bg-[#1D3B6F] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#13294B] disabled:opacity-40"
          >
            Add a shop
          </button>
        </div>
      </div>
      <p className="text-sm text-[#5E6A7E]">
        Parts counters and appliance workshops. Visit the shop, note its
        licence, owner ID and deposit, then make it active.
      </p>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${filter === key ? "bg-[#1D3B6F] text-white" : "border border-[#E3E8EF] bg-white hover:bg-[#EEF2F8]"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {loadError ? <p className="text-sm text-[#B3261E]">{loadError}</p> : null}
      {adding ? (
        <ShopForm
          shop={null}
          onDone={async () => {
            setAdding(false);
            await load();
          }}
          onCancel={() => setAdding(false)}
        />
      ) : null}
      {visible === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : visible.length === 0 ? (
        <div className="rounded-3xl border border-[#E3E8EF] bg-white p-8 text-center text-[#5E6A7E]">
          No shops here yet.
        </div>
      ) : (
        visible.map((s) => <ShopCard key={s.id} shop={s} onChanged={load} />)
      )}
    </section>
  );
}

function ShopCard({
  shop,
  onChanged,
}: {
  shop: ShopRow;
  onChanged: () => PromiseLike<void>;
}) {
  const supabase = getSupabase()!;
  const [mode, setMode] = useState<"activate" | "paused" | "rejected" | null>(
    null,
  );
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(status: string, text: string | null) {
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc("staff_set_shop_status", {
      p_id: shop.id,
      p_status: status,
      p_note: text,
    });
    setBusy(false);
    if (err) {
      setError(
        err.message === "invalid_step" && status === "active"
          ? NEEDS_CHECKS
          : (SERVER_ERRORS[err.message] ?? err.message),
      );
      return;
    }
    setMode(null);
    setNote("");
    await onChanged();
  }

  async function submitNote() {
    const text = note.trim();
    if (text.length < 1 || text.length > 500) {
      setError("Write a note of 1 to 500 characters first.");
      return;
    }
    await send(mode!, text);
  }

  const badge =
    shop.status === "applied"
      ? "bg-[#FBE4E2] text-[#B3261E]"
      : shop.status === "verifying" || shop.status === "paused"
        ? "bg-[#FFF3D6] text-[#8A6100]"
        : shop.status === "active"
          ? "bg-[#E1F3E8] text-[#1B7A43]"
          : "bg-[#EEF2F8] text-[#5E6A7E]";

  const canActivate =
    shop.status === "applied" ||
    shop.status === "verifying" ||
    shop.status === "paused";
  const pin = `${shop.lat}, ${shop.lng}`;

  if (editing) {
    return (
      <ShopForm
        shop={shop}
        onDone={async () => {
          setEditing(false);
          await onChanged();
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <article className="rounded-3xl border border-[#E3E8EF] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${badge}`}
        >
          {STATUS_LABEL[shop.status] ?? shop.status}
        </span>
        <span className="text-lg font-bold">{shop.name}</span>
        {shop.abilities.map((a) => (
          <span
            key={a}
            className="rounded-full bg-[#EEF2F8] px-3 py-1 text-xs font-semibold text-[#1D3B6F]"
          >
            {ABILITY_LABEL[a] ?? a}
          </span>
        ))}
        <span className="ml-auto text-sm text-[#5E6A7E]">
          Added {when(shop.created_at)}
        </span>
      </div>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <p>
          <b>Address:</b> {shop.address}, {shop.pincode}
        </p>
        <p>
          <b>Phone:</b>{" "}
          <a
            href={`tel:${shop.phone}`}
            className="font-semibold text-[#1D3B6F] underline"
          >
            {shop.phone}
          </a>
        </p>
        <p>
          <b>Hours:</b> {shop.hours ?? "Not recorded"}
        </p>
        <p>
          <b>Deposit:</b> {rupees(shop.deposit_paise)}
        </p>
        <p>
          <b>Visited:</b>{" "}
          {shop.visited_at ? when(shop.visited_at) : "Not visited yet"}
        </p>
        <p>
          <b>Owner:</b> {shop.owner_name ?? "Not recorded"}{" "}
          {shop.owner_id_last4 ? `ID ••••${shop.owner_id_last4}` : ""}
        </p>
        <p>
          <b>Licence:</b> {shop.licence_note ?? "Not recorded"}
        </p>
        <p>
          <b>Map pin:</b>{" "}
          <a
            href={`https://www.google.com/maps?q=${shop.lat},${shop.lng}`}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-[#1D3B6F] underline"
          >
            {pin}
          </a>
        </p>
      </div>
      {shop.note ? (
        <p className="mt-3 text-sm">
          <b>Note:</b> {shop.note}
        </p>
      ) : null}

      {mode === null ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {shop.status === "applied" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => send("verifying", null)}
              className="rounded-full bg-[#1D3B6F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#13294B] disabled:opacity-40"
            >
              Start checks
            </button>
          ) : null}
          {canActivate ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setError(null);
                setMode("activate");
              }}
              className="rounded-full bg-[#1B7A43] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#145C32] disabled:opacity-40"
            >
              Make active
            </button>
          ) : null}
          {shop.status === "active" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setError(null);
                setMode("paused");
              }}
              className="rounded-full border border-[#8A6100] px-5 py-2.5 text-sm font-semibold text-[#8A6100] hover:bg-[#FFF3D6] disabled:opacity-40"
            >
              Pause
            </button>
          ) : null}
          {shop.status !== "rejected" ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditing(true)}
                className="rounded-full border border-[#E3E8EF] px-5 py-2.5 text-sm font-semibold hover:bg-[#EEF2F8] disabled:opacity-40"
              >
                Edit
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setError(null);
                  setMode("rejected");
                }}
                className="rounded-full border border-[#B3261E] px-5 py-2.5 text-sm font-semibold text-[#B3261E] hover:bg-[#FBE4E2] disabled:opacity-40"
              >
                Reject
              </button>
            </>
          ) : null}
        </div>
      ) : null}

      {mode === "activate" ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-[#EEF2F8] p-4">
          <span className="text-sm font-semibold">
            Make {shop.name} active? Customers will be able to use this shop.
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => send("active", null)}
            className="rounded-full bg-[#1B7A43] px-5 py-2 text-sm font-semibold text-white hover:bg-[#145C32] disabled:opacity-40"
          >
            Yes, make active
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode(null);
              setError(null);
            }}
            className="rounded-full border border-[#E3E8EF] bg-white px-5 py-2 text-sm font-semibold hover:bg-[#E3E8EF] disabled:opacity-40"
          >
            Cancel
          </button>
        </div>
      ) : null}
      {mode === "paused" || mode === "rejected" ? (
        <div className="mt-4 flex flex-col gap-3">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder={
              mode === "paused"
                ? "Why the shop is paused (required)"
                : "Why the shop is rejected (required). It cannot move again."
            }
            className="rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm outline-none focus:border-[#1D3B6F]"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={submitNote}
              className={`rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40 ${mode === "paused" ? "bg-[#8A6100] hover:bg-[#6B4B00]" : "bg-[#B3261E] hover:bg-[#8E1E18]"}`}
            >
              {mode === "paused" ? "Pause shop" : "Reject shop"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode(null);
                setNote("");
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

function ShopForm({
  shop,
  onDone,
  onCancel,
}: {
  shop: ShopRow | null;
  onDone: () => Promise<void>;
  onCancel: () => void;
}) {
  const supabase = getSupabase()!;
  const [name, setName] = useState(shop?.name ?? "");
  const [address, setAddress] = useState(shop?.address ?? "");
  const [pincode, setPincode] = useState(shop?.pincode ?? "");
  const [lat, setLat] = useState(shop ? String(shop.lat) : "");
  const [lng, setLng] = useState(shop ? String(shop.lng) : "");
  const [phone, setPhone] = useState(shop?.phone ?? "");
  const [hours, setHours] = useState(shop?.hours ?? "");
  const [parts, setParts] = useState(shop?.abilities.includes("parts") ?? false);
  const [workshop, setWorkshop] = useState(
    shop?.abilities.includes("workshop") ?? false,
  );
  const [ownerName, setOwnerName] = useState(shop?.owner_name ?? "");
  const [licence, setLicence] = useState(shop?.licence_note ?? "");
  const [idLast4, setIdLast4] = useState(shop?.owner_id_last4 ?? "");
  const [deposit, setDeposit] = useState(
    shop ? String(shop.deposit_paise / 100) : "",
  );
  const [visited, setVisited] = useState(shop?.visited_at != null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const latN = Number(lat);
    const lngN = Number(lng);
    const depositN = deposit.trim() === "" ? 0 : Number(deposit);
    const abilities = [parts ? "parts" : null, workshop ? "workshop" : null]
      .filter(Boolean);
    if (
      name.trim().length < 1 ||
      address.trim().length < 1 ||
      !/^\d{6}$/.test(pincode.trim()) ||
      !/^[6-9]\d{9}$/.test(phone.trim()) ||
      lat.trim() === "" ||
      lng.trim() === "" ||
      !Number.isFinite(latN) ||
      !Number.isFinite(lngN) ||
      abilities.length === 0
    ) {
      setError(BAD_SHOP);
      return;
    }
    if (!Number.isFinite(depositN) || depositN < 0) {
      setError("The deposit must be an amount in rupees, zero or more.");
      return;
    }
    if (idLast4.trim() !== "" && !/^[A-Za-z0-9]{4}$/.test(idLast4.trim())) {
      setError("The owner ID needs the last 4 letters or digits.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc("staff_save_shop", {
      p_id: shop?.id ?? null,
      p_shop: {
        name: name.trim(),
        address: address.trim(),
        pincode: pincode.trim(),
        lat: latN,
        lng: lngN,
        phone: phone.trim(),
        hours: hours.trim(),
        abilities,
        owner_name: ownerName.trim(),
        licence_note: licence.trim(),
        owner_id_last4: idLast4.trim(),
        deposit_paise: Math.round(depositN * 100),
        visited,
      },
    });
    setBusy(false);
    if (err) {
      setError(SERVER_ERRORS[err.message] ?? err.message);
      return;
    }
    await onDone();
  }

  const input =
    "rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm outline-none focus:border-[#1D3B6F]";
  const label = "flex flex-col gap-1 text-sm font-semibold";

  return (
    <article className="rounded-3xl border border-[#E3E8EF] bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold">
        {shop ? `Edit ${shop.name}` : "Add a shop"}
      </h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Shop name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={input}
          />
        </label>
        <label className={label}>
          Phone (10 digits)
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="numeric"
            maxLength={10}
            className={input}
          />
        </label>
        <label className={`${label} sm:col-span-2`}>
          Address
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className={input}
          />
        </label>
        <label className={label}>
          Pincode
          <input
            value={pincode}
            onChange={(e) => setPincode(e.target.value)}
            inputMode="numeric"
            maxLength={6}
            className={input}
          />
        </label>
        <label className={label}>
          Opening hours
          <input
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            placeholder="For example 10am to 8pm, closed Sunday"
            className={input}
          />
        </label>
        <label className={label}>
          Map pin: latitude
          <input
            type="number"
            step="any"
            value={lat}
            onChange={(e) => setLat(e.target.value)}
            className={input}
          />
        </label>
        <label className={label}>
          Map pin: longitude
          <input
            type="number"
            step="any"
            value={lng}
            onChange={(e) => setLng(e.target.value)}
            className={input}
          />
        </label>
        <fieldset className="flex flex-wrap items-center gap-4 text-sm sm:col-span-2">
          <legend className="mb-1 font-semibold">What the shop does</legend>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={parts}
              onChange={(e) => setParts(e.target.checked)}
            />
            Parts counter
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={workshop}
              onChange={(e) => setWorkshop(e.target.checked)}
            />
            Workshop
          </label>
        </fieldset>
        <label className={label}>
          Owner name
          <input
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            className={input}
          />
        </label>
        <label className={label}>
          Owner ID, last 4 letters or digits
          <input
            value={idLast4}
            onChange={(e) => setIdLast4(e.target.value)}
            maxLength={4}
            className={input}
          />
        </label>
        <label className={`${label} sm:col-span-2`}>
          Licence or GST note
          <input
            value={licence}
            onChange={(e) => setLicence(e.target.value)}
            className={input}
          />
        </label>
        <label className={label}>
          Deposit in rupees
          <input
            type="number"
            min={0}
            step="any"
            value={deposit}
            onChange={(e) => setDeposit(e.target.value)}
            className={input}
          />
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold sm:self-end sm:pb-2">
          <input
            type="checkbox"
            checked={visited}
            onChange={(e) => setVisited(e.target.checked)}
          />
          Our team has visited the shop
        </label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={save}
          className="rounded-full bg-[#1D3B6F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#13294B] disabled:opacity-40"
        >
          {shop ? "Save changes" : "Add shop"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="rounded-full border border-[#E3E8EF] px-5 py-2.5 text-sm font-semibold hover:bg-[#EEF2F8] disabled:opacity-40"
        >
          Cancel
        </button>
      </div>
      {error ? <p className="mt-2 text-sm text-[#B3261E]">{error}</p> : null}
    </article>
  );
}
