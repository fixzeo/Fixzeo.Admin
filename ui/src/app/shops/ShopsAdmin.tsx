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
  appliances: string[];
  address_proof_kind: string | null;
  status: ShopStatus;
  owner_name: string | null;
  licence_note: string | null;
  owner_id_last4: string | null;
  deposit_paise: number;
  value_cap_paise: number;
  visited_at: string | null;
  note: string | null;
  created_at: string;
  self_registered?: boolean;
  submitted_at?: string | null;
  email?: string | null;
  gst_no?: string | null;
  categories?: string[];
  service_radius_m?: number;
  delivers?: boolean;
  payout_holder?: string | null;
  payout_ifsc?: string | null;
  payout_upi?: string | null;
  payout_account_last4?: string | null;
  documents_total?: number;
  documents_pending?: number;
  missing_documents?: string[];
}

interface DocRow {
  id: string;
  kind: string;
  path: string;
  status: "pending" | "accepted" | "rejected";
  note: string | null;
  created_at: string;
}

const DOC_LABEL: Record<string, string> = {
  licence: "Shop licence",
  gst: "GST certificate",
  id_proof: "Owner ID",
  address_proof: "Address proof",
  shopfront: "Shop front photo",
  bank_proof: "Bank proof",
  other: "Other",
};

const STATUS_LABEL: Record<string, string> = {
  applied: "Applied",
  verifying: "Verifying",
  active: "Active",
  paused: "Paused",
  rejected: "Rejected",
};

const APPLIANCES: [string, string][] = [
  ["grinder", "Grinder"],
  ["mixer", "Mixer"],
  ["washing_machine", "Washing machine"],
  ["fridge", "Fridge"],
  ["ac", "AC"],
  ["microwave", "Microwave"],
  ["geyser", "Geyser"],
  ["tv", "TV"],
  ["ro", "RO water purifier"],
  ["stabiliser", "Stabiliser"],
  ["water_pump", "Water pump"],
  ["gas_stove", "Gas stove"],
];
const APPLIANCE_LABEL: Record<string, string> = Object.fromEntries(APPLIANCES);
const PROOFS: [string, string][] = [
  ["licence", "Shop licence"],
  ["rent_agreement", "Rent agreement"],
  ["electricity_bill", "Electricity bill"],
  ["other", "Other document"],
];
const PROOF_LABEL: Record<string, string> = Object.fromEntries(PROOFS);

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
  "Needs a visit, a licence note, an owner ID, an address proof, a deposit (and appliances for a workshop) before going active.";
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
      <ShopLinks />
      <MaterialReview />
      <MaterialDisputes />
      <ShopPayouts />
      <ServiceMaterials />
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
        {shop.abilities.includes("workshop") ? (
          <ValueCap shop={shop} onChanged={onChanged} />
        ) : null}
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
          <b>Address proof:</b>{" "}
          {shop.address_proof_kind
            ? (PROOF_LABEL[shop.address_proof_kind] ?? shop.address_proof_kind)
            : "Not recorded"}
        </p>
        <p>
          <b>Repairs:</b>{" "}
          {shop.appliances.length
            ? shop.appliances.map((a) => APPLIANCE_LABEL[a] ?? a).join(", ")
            : "No appliances"}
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
        {shop.self_registered ? (
          <>
            <p>
              <b>Registered by the owner:</b>{" "}
              {shop.submitted_at ? `sent ${when(shop.submitted_at)}` : "not sent for review yet"}
            </p>
            <p>
              <b>Email / GST:</b> {shop.email ?? "none"} / {shop.gst_no ?? "none"}
            </p>
            <p>
              <b>Serves:</b> {(shop.service_radius_m ?? 0) / 1000} km{shop.delivers ? ", delivers" : ""}
              {shop.categories?.length ? ` · ${shop.categories.join(", ")}` : ""}
            </p>
            <p>
              <b>Payout:</b> {shop.payout_holder ?? "no name"} · {shop.payout_upi ?? "no UPI"}
              {shop.payout_ifsc ? ` · ${shop.payout_ifsc}` : ""}
              {shop.payout_account_last4 ? ` ••••${shop.payout_account_last4}` : ""}
            </p>
          </>
        ) : null}
      </div>
      {shop.self_registered || (shop.documents_total ?? 0) > 0 ? <ShopDocuments shop={shop} onChanged={onChanged} /> : null}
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
  const [appliances, setAppliances] = useState<string[]>(shop?.appliances ?? []);
  const [proof, setProof] = useState(shop?.address_proof_kind ?? "");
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
        appliances: workshop ? appliances : [],
        address_proof_kind: proof,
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
        {workshop ? (
          <fieldset className="flex flex-wrap items-center gap-4 text-sm sm:col-span-2">
            <legend className="mb-1 font-semibold">Appliances it repairs</legend>
            {APPLIANCES.map(([code, name]) => (
              <label key={code} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={appliances.includes(code)}
                  onChange={(e) =>
                    setAppliances(
                      e.target.checked
                        ? [...appliances, code]
                        : appliances.filter((a) => a !== code),
                    )
                  }
                />
                {name}
              </label>
            ))}
          </fieldset>
        ) : null}
        <label className={label}>
          Address proof seen
          <select
            value={proof}
            onChange={(e) => setProof(e.target.value)}
            className={input}
          >
            <option value="">Not seen yet</option>
            {PROOFS.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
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


/** The papers an owner sent: open each one, accept it or reject it with a reason. */
function ShopDocuments({ shop, onChanged }: { shop: ShopRow; onChanged: () => PromiseLike<void> }) {
  const supabase = getSupabase()!;
  const [docs, setDocs] = useState<DocRow[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      supabase.rpc("staff_shop_docs", { p_shop_id: shop.id }).then(async ({ data, error: err }) => {
        if (err) {
          setError(err.message);
          return;
        }
        const rows = data as DocRow[];
        setDocs(rows);
        const next: Record<string, string> = {};
        for (const d of rows) {
          const signed = await supabase.storage.from("shop-docs").createSignedUrl(d.path, 600);
          if (signed.data) next[d.id] = signed.data.signedUrl;
        }
        setUrls(next);
      }),
    [supabase, shop.id],
  );
  useEffect(() => {
    load();
  }, [load]);

  async function review(id: string, status: "accepted" | "rejected", why: string | null) {
    setBusy(id);
    setError(null);
    const { error: err } = await supabase.rpc("staff_review_document", { p_doc_id: id, p_status: status, p_note: why });
    setBusy(null);
    if (err) {
      setError(err.message === "invalid_step" ? "A rejection needs a reason of up to 300 characters." : err.message);
      return;
    }
    setRejecting(null);
    setNote("");
    await load();
    await onChanged();
  }

  return (
    <div className="mt-4 rounded-2xl border border-[#E3E8EF] p-4">
      <b>Documents</b>
      {shop.missing_documents?.length ? (
        <p className="text-sm text-[#B3261E]">
          Still missing: {shop.missing_documents.map((k) => DOC_LABEL[k] ?? k).join(", ")}
        </p>
      ) : null}
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {docs === null ? (
        <p className="text-sm text-[#5E6A7E]">Loading…</p>
      ) : docs.length === 0 ? (
        <p className="text-sm text-[#5E6A7E]">Nothing uploaded yet.</p>
      ) : (
        docs.map((d) => (
          <div key={d.id} className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            <span className="w-40 font-semibold">{DOC_LABEL[d.kind] ?? d.kind}</span>
            {urls[d.id] ? (
              <a href={urls[d.id]} target="_blank" rel="noreferrer" className="font-semibold text-[#1D3B6F] underline">
                Open
              </a>
            ) : null}
            <span className="rounded-full bg-[#EEF2F8] px-3 py-1 text-xs font-bold uppercase">{d.status}</span>
            {d.note ? <span className="text-[#5E6A7E]">{d.note}</span> : null}
            {d.status === "pending" && rejecting !== d.id ? (
              <>
                <button type="button" disabled={busy === d.id} onClick={() => review(d.id, "accepted", null)} className="rounded-full bg-[#1B7A43] px-3 py-1 text-xs font-semibold text-white disabled:opacity-40">
                  Accept
                </button>
                <button type="button" onClick={() => { setRejecting(d.id); setNote(""); }} className="rounded-full border border-[#E3E8EF] px-3 py-1 text-xs font-semibold">
                  Reject
                </button>
              </>
            ) : null}
            {rejecting === d.id ? (
              <>
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason (the owner sees it)" className="min-w-56 flex-1 rounded-xl border border-[#E3E8EF] px-3 py-1 text-sm" />
                <button type="button" disabled={busy === d.id || note.trim() === ""} onClick={() => review(d.id, "rejected", note.trim())} className="rounded-full bg-[#B3261E] px-3 py-1 text-xs font-semibold text-white disabled:opacity-40">
                  Confirm reject
                </button>
                <button type="button" onClick={() => setRejecting(null)} className="rounded-full border border-[#E3E8EF] px-3 py-1 text-xs font-semibold">
                  Cancel
                </button>
              </>
            ) : null}
          </div>
        ))
      )}
    </div>
  );
}

interface ProposalRow {
  part_id: string;
  name: string;
  trade: string;
  unit: string;
  status: string;
  note: string | null;
  shop_name: string | null;
  created_at: string;
  similar: { part_id: string; name: string }[];
}

const PART_ERRORS: Record<string, string> = {
  not_found: "Not found, or this account is not staff. Refresh.",
  invalid_step: "Already decided, or a rejection is missing its reason.",
  invalid_part: "Pick an active catalogue part to merge into.",
};

/** Materials a shop asked to add: staff approve (optionally with a Hindi name), reject with a reason, or merge into an existing part. */
export function MaterialReview() {
  const supabase = getSupabase()!;
  const [rows, setRows] = useState<ProposalRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [hindi, setHindi] = useState<Record<string, string>>({});

  const load = useCallback(
    () =>
      supabase.rpc("staff_material_proposals", { p_status: "pending_review" }).then(({ data, error: err }) => {
        if (err) {
          setError(err.message);
          return;
        }
        setError(null);
        setRows(data as ProposalRow[]);
      }),
    [supabase],
  );
  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function decide(id: string, decision: "approve" | "reject" | "merge", mergeInto: string | null, why: string | null) {
    setBusy(id);
    setError(null);
    const { error: err } = await supabase.rpc("staff_decide_part", {
      p_part_id: id,
      p_decision: decision,
      p_merge_into: mergeInto,
      p_note: why,
      p_name_hi: hindi[id]?.trim() || null,
    });
    setBusy(null);
    if (err) {
      setError(PART_ERRORS[err.message] ?? err.message);
      return;
    }
    setRejecting(null);
    setNote("");
    await load();
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-[#E3E8EF] bg-white p-5">
      <h2 className="text-xl font-extrabold">New materials shops asked for</h2>
      <p className="text-sm text-[#5E6A7E]">
        A shop can stock a material only after it is in the catalogue. Approve it, merge it into a part we already have, or reject it
        with a reason the shop sees.
      </p>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-[#5E6A7E]">Nothing waiting.</p>
      ) : (
        rows.map((r) => (
          <article key={r.part_id} className="rounded-2xl border border-[#E3E8EF] p-4">
            <div className="flex flex-wrap items-center gap-3">
              <b>{r.name}</b>
              <span className="rounded-full bg-[#EEF2F8] px-3 py-1 text-xs font-bold uppercase">{r.trade}</span>
              <span className="text-sm text-[#5E6A7E]">per {r.unit}</span>
              <span className="ml-auto text-sm text-[#5E6A7E]">
                {r.shop_name ?? "A shop"} · {when(r.created_at)}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                value={hindi[r.part_id] ?? ""}
                onChange={(e) => setHindi({ ...hindi, [r.part_id]: e.target.value })}
                placeholder="Hindi name (optional)"
                className="min-w-48 rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={busy === r.part_id}
                onClick={() => decide(r.part_id, "approve", null, null)}
                className="rounded-full bg-[#1B7A43] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
              >
                Approve
              </button>
              {rejecting !== r.part_id ? (
                <button
                  type="button"
                  onClick={() => {
                    setRejecting(r.part_id);
                    setNote("");
                  }}
                  className="rounded-full border border-[#E3E8EF] px-4 py-2 text-sm font-semibold hover:bg-[#EEF2F8]"
                >
                  Reject
                </button>
              ) : null}
            </div>
            {r.similar.length ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-[#5E6A7E]">Same as:</span>
                {r.similar.map((m) => (
                  <button
                    key={m.part_id}
                    type="button"
                    disabled={busy === r.part_id}
                    onClick={() => decide(r.part_id, "merge", m.part_id, null)}
                    className="rounded-full border border-[#E3E8EF] px-3 py-1 text-xs font-semibold hover:bg-[#EEF2F8] disabled:opacity-40"
                  >
                    Merge into {m.name}
                  </button>
                ))}
              </div>
            ) : null}
            {rejecting === r.part_id ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={300}
                  placeholder="Reason (the shop sees it)"
                  className="min-w-64 flex-1 rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={busy === r.part_id || note.trim() === ""}
                  onClick={() => decide(r.part_id, "reject", null, note.trim())}
                  className="rounded-full bg-[#B3261E] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Confirm reject
                </button>
                <button type="button" onClick={() => setRejecting(null)} className="rounded-full border border-[#E3E8EF] px-4 py-2 text-sm font-semibold">
                  Cancel
                </button>
              </div>
            ) : null}
          </article>
        ))
      )}
    </section>
  );
}

interface MappingRow {
  service_id: string;
  service_code: string;
  service_name: string;
  part_id: string;
  part_name: string;
  unit: string;
  quantity: number;
}

/**
 * Which materials a service normally needs. Customers see them (priced from nearby shops) before booking, and the
 * expert is offered them to add to the job in one tap. This list is a business input: only staff change it.
 */
function ServiceMaterials() {
  const supabase = getSupabase()!;
  const [rows, setRows] = useState<MappingRow[] | null>(null);
  const [services, setServices] = useState<{ id: string; name_en: string }[]>([]);
  const [parts, setParts] = useState<{ id: string; name_en: string }[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [partId, setPartId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      supabase.rpc("staff_service_materials").then(({ data, error: err }) => {
        if (err) {
          setError(err.message);
          return;
        }
        setError(null);
        setRows(data as MappingRow[]);
      }),
    [supabase],
  );
  const loadOptions = useCallback(
    () =>
      Promise.all([
        supabase.from("services").select("id, name_en").eq("is_active", true).order("name_en"),
        supabase.from("parts").select("id, name_en").eq("status", "active").order("name_en"),
      ]).then(([svc, prt]) => {
        setServices((svc.data as { id: string; name_en: string }[]) ?? []);
        setParts((prt.data as { id: string; name_en: string }[]) ?? []);
      }),
    [supabase],
  );
  useEffect(() => {
    load();
    loadOptions();
  }, [load, loadOptions]);

  async function save(service: string, part: string, qty: number | null) {
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc("staff_set_service_material", {
      p_service_id: service,
      p_part_id: part,
      p_quantity: qty,
    });
    setBusy(false);
    if (err) {
      setError(err.message === "invalid_qty" ? "Quantity must be more than 0 and at most 100." : err.message);
      return;
    }
    await load();
  }

  const qty = Number(quantity);
  const valid = serviceId !== "" && partId !== "" && Number.isFinite(qty) && qty > 0 && qty <= 100;

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-[#E3E8EF] bg-white p-5">
      <h2 className="text-xl font-extrabold">Materials each service needs</h2>
      <p className="text-sm text-[#5E6A7E]">
        Customers see these, priced from shops near them, before they book. Experts can add them to a job in one tap.
      </p>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      <div className="flex flex-wrap items-end gap-2">
        <select
          value={serviceId}
          onChange={(e) => setServiceId(e.target.value)}
          className="min-w-56 flex-1 rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm"
          aria-label="Service"
        >
          <option value="">Choose a service</option>
          {services.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name_en}
            </option>
          ))}
        </select>
        <select
          value={partId}
          onChange={(e) => setPartId(e.target.value)}
          className="min-w-56 flex-1 rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm"
          aria-label="Material"
        >
          <option value="">Choose a material</option>
          {parts.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name_en}
            </option>
          ))}
        </select>
        <input
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          inputMode="decimal"
          aria-label="Quantity"
          className="w-20 rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm"
        />
        <button
          type="button"
          disabled={busy || !valid}
          onClick={() => save(serviceId, partId, qty)}
          className="rounded-full bg-[#14213D] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          Save
        </button>
      </div>
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-[#5E6A7E]">No service has a material yet.</p>
      ) : (
        rows.map((r) => (
          <div key={`${r.service_id}-${r.part_id}`} className="flex flex-wrap items-center gap-3 border-t border-[#E3E8EF] pt-2">
            <span className="flex-1">
              <b>{r.service_name}</b> needs {r.quantity} {r.unit} of <b>{r.part_name}</b>
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => save(r.service_id, r.part_id, null)}
              className="rounded-full border border-[#E3E8EF] px-4 py-1.5 text-sm font-semibold hover:bg-[#EEF2F8] disabled:opacity-40"
            >
              Remove
            </button>
          </div>
        ))
      )}
    </section>
  );
}

interface BalanceRow {
  shop_id: string;
  name: string;
  unsettled_paise: number;
  open_settlement: { id: string; amount_paise: number; status: "pending" | "processing" } | null;
  payout_on_file: boolean;
}

const PAYOUT_ERRORS: Record<string, string> = {
  not_found: "Not found, or this account is not staff. Refresh.",
  invalid_step:
    "Not allowed now: a settlement may already be open, nothing is owed, or a reference is missing for 'paid'.",
};

/**
 * What Fixzeo owes each shop for materials used. A settlement is a record: staff make the transfer outside Fixzeo
 * and then enter its reference. The payout frequency is a business decision that is still unset.
 */
function ShopPayouts() {
  const supabase = getSupabase()!;
  const [rows, setRows] = useState<BalanceRow[] | null>(null);
  const [frequency, setFrequency] = useState("unset");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reference, setReference] = useState<Record<string, string>>({});

  const load = useCallback(
    () =>
      supabase.rpc("staff_shop_balances").then(({ data, error: err }) => {
        if (err) {
          setError(err.message);
          return;
        }
        setError(null);
        const d = data as { frequency: string; shops: BalanceRow[] };
        setFrequency(d.frequency);
        setRows(d.shops);
      }),
    [supabase],
  );
  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function run(key: string, call: PromiseLike<{ error: { message: string } | null }>) {
    setBusy(key);
    setError(null);
    const { error: err } = await call;
    setBusy(null);
    if (err) {
      setError(PAYOUT_ERRORS[err.message] ?? err.message);
      return;
    }
    await load();
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-[#E3E8EF] bg-white p-5">
      <h2 className="text-xl font-extrabold">Shop payouts</h2>
      <p className="text-sm text-[#5E6A7E]">
        Money owed to shops for materials customers used. Payout schedule:{" "}
        <b>{frequency === "unset" ? "not decided yet" : frequency}</b>. Marking a settlement paid only records the
        reference of a transfer you made outside Fixzeo.
      </p>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-[#5E6A7E]">No shop is owed anything.</p>
      ) : (
        rows.map((r) => (
          <article key={r.shop_id} className="rounded-2xl border border-[#E3E8EF] p-4">
            <div className="flex flex-wrap items-center gap-3">
              <b>{r.name}</b>
              <span className="text-sm text-[#5E6A7E]">
                {r.payout_on_file ? "Payout details on file" : "No payout details yet"}
              </span>
              <span className="ml-auto text-lg font-extrabold">
                {r.open_settlement ? rupees(r.open_settlement.amount_paise) : rupees(r.unsettled_paise)}
              </span>
            </div>
            {r.open_settlement ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#EEF2F8] px-3 py-1 text-xs font-bold uppercase">
                  {r.open_settlement.status}
                </span>
                <input
                  value={reference[r.shop_id] ?? ""}
                  onChange={(e) => setReference({ ...reference, [r.shop_id]: e.target.value })}
                  maxLength={120}
                  placeholder="Transfer reference (required to mark paid)"
                  className="min-w-64 flex-1 rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm"
                />
                {r.open_settlement.status === "pending" ? (
                  <button
                    type="button"
                    disabled={busy === r.shop_id}
                    onClick={() =>
                      run(r.shop_id, supabase.rpc("staff_update_settlement", { p_settlement_id: r.open_settlement!.id, p_status: "processing" }))
                    }
                    className="rounded-full border border-[#E3E8EF] px-4 py-2 text-sm font-semibold hover:bg-[#EEF2F8] disabled:opacity-40"
                  >
                    Transfer started
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={busy === r.shop_id || !(reference[r.shop_id] ?? "").trim()}
                  onClick={() =>
                    run(
                      r.shop_id,
                      supabase.rpc("staff_update_settlement", {
                        p_settlement_id: r.open_settlement!.id,
                        p_status: "paid",
                        p_reference: reference[r.shop_id],
                      }),
                    )
                  }
                  className="rounded-full bg-[#1B7A43] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Mark paid
                </button>
                <button
                  type="button"
                  disabled={busy === r.shop_id}
                  onClick={() =>
                    run(r.shop_id, supabase.rpc("staff_update_settlement", { p_settlement_id: r.open_settlement!.id, p_status: "cancelled" }))
                  }
                  className="rounded-full border border-[#E3E8EF] px-4 py-2 text-sm font-semibold hover:bg-[#EEF2F8] disabled:opacity-40"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="mt-3">
                <button
                  type="button"
                  disabled={busy === r.shop_id || r.unsettled_paise <= 0}
                  onClick={() => run(r.shop_id, supabase.rpc("staff_create_settlement", { p_shop_id: r.shop_id }))}
                  className="rounded-full bg-[#14213D] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  Prepare settlement
                </button>
              </div>
            )}
          </article>
        ))
      )}
    </section>
  );
}

interface DisputeRow {
  id: string;
  reason: string;
  detail: string | null;
  raised_role: string;
  part_name: string;
  shop_name: string;
  pro_name: string;
  created_at: string;
  qty_confirmed: number;
  qty_handed: number | null;
  qty_received: number | null;
  qty_issued: number;
  qty_return_sent: number;
  qty_return_received: number;
  source?: string;
}

const DISPUTE_ERRORS: Record<string, string> = {
  not_found: "Not found, or this account is not staff. Refresh.",
  invalid_step: "Write a note of 1 to 500 characters, or this dispute was already settled.",
  invalid_qty: "That quantity is not allowed for this dispute.",
};

/** Counts that did not match: staff settle each with a note. Nothing here changes what the customer is charged. */
function MaterialDisputes() {
  const supabase = getSupabase()!;
  const [rows, setRows] = useState<DisputeRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [note, setNote] = useState<Record<string, string>>({});

  const load = useCallback(
    () =>
      supabase.rpc("staff_disputes", { p_status: "open" }).then(({ data, error: err }) => {
        if (err) {
          setError(err.message);
          return;
        }
        setError(null);
        setRows((data as DisputeRow[]).filter((d) => d.source !== "local"));
      }),
    [supabase],
  );
  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function resolve(id: string, action: "issue" | "cancel" | "close_return") {
    setBusy(id);
    setError(null);
    const q = qty[id]?.trim();
    const { error: err } = await supabase.rpc("staff_resolve_dispute", {
      p_dispute_id: id,
      p_action: action,
      p_qty: action === "cancel" || q === undefined || q === "" ? null : Number(q),
      p_note: note[id] ?? "",
    });
    setBusy(null);
    if (err) {
      setError(DISPUTE_ERRORS[err.message] ?? err.message);
      return;
    }
    await load();
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-[#E3E8EF] bg-white p-5">
      <h2 className="text-xl font-extrabold">Material count disputes</h2>
      <p className="text-sm text-[#5E6A7E]">
        Raised when the shop and the expert counted differently at handover, or a return came back short or damaged.
      </p>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {rows === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-[#5E6A7E]">No open disputes.</p>
      ) : (
        rows.map((r) => {
          const handover = r.qty_issued === 0;
          return (
            <article key={r.id} className="rounded-2xl border border-[#E3E8EF] p-4">
              <div className="flex flex-wrap items-center gap-3">
                <b>{r.part_name}</b>
                <span className="rounded-full bg-[#FBE4E2] px-3 py-1 text-xs font-bold uppercase text-[#B3261E]">
                  {r.reason.replace("_", " ")}
                </span>
                <span className="ml-auto text-sm text-[#5E6A7E]">{when(r.created_at)}</span>
              </div>
              <p className="mt-2 text-sm">
                <b>Shop:</b> {r.shop_name} · <b>Expert:</b> {r.pro_name}
              </p>
              <p className="text-sm text-[#5E6A7E]">{r.detail}</p>
              <p className="text-sm">
                {handover
                  ? `Confirmed ${r.qty_confirmed}, shop handed ${r.qty_handed ?? "-"}, expert received ${r.qty_received ?? "-"}`
                  : `Expert sent back ${r.qty_return_sent}, shop received ${r.qty_return_received}`}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  value={qty[r.id] ?? ""}
                  onChange={(e) => setQty({ ...qty, [r.id]: e.target.value })}
                  placeholder={handover ? "Agreed quantity" : "Quantity that came back"}
                  className="w-44 rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm"
                />
                <input
                  value={note[r.id] ?? ""}
                  onChange={(e) => setNote({ ...note, [r.id]: e.target.value })}
                  maxLength={500}
                  placeholder="Note (required)"
                  className="min-w-64 flex-1 rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm"
                />
                {handover ? (
                  <>
                    <button
                      type="button"
                      disabled={busy === r.id}
                      onClick={() => resolve(r.id, "issue")}
                      className="rounded-full bg-[#1B7A43] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                    >
                      Issue this quantity
                    </button>
                    <button
                      type="button"
                      disabled={busy === r.id}
                      onClick={() => resolve(r.id, "cancel")}
                      className="rounded-full border border-[#E3E8EF] px-4 py-2 text-sm font-semibold hover:bg-[#EEF2F8] disabled:opacity-40"
                    >
                      Cancel the item
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busy === r.id}
                    onClick={() => resolve(r.id, "close_return")}
                    className="rounded-full bg-[#1B7A43] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                  >
                    Close the return
                  </button>
                )}
              </div>
            </article>
          );
        })
      )}
    </section>
  );
}

interface LinkRow {
  id: string;
  status: "pending" | "approved" | "paused";
  owner_status?: "pending" | "approved" | "rejected";
  appliances: string[];
  note: string | null;
  requested_at: string;
  shop_name: string;
  shop_address: string;
  shop_status: string;
  shop_appliances: string[];
  pro_name: string;
  pro_phone: string;
  pro_level: number;
  pro_appliances: string[];
}

const LINK_ERRORS: Record<string, string> = {
  not_found: "Not found, or this account is not staff. Refresh.",
  invalid_step:
    "Not possible: the shop must be an active workshop, and pausing needs a reason.",
  invalid_appliances: "The appliances must be ones the shop repairs.",
  owner_pending: "The shop owner has not approved this expert yet.",
};

/** Experts asking to work with a shop for appliances: staff check and approve, pause or end each link. */
function ShopLinks() {
  const supabase = getSupabase()!;
  const [links, setLinks] = useState<LinkRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ id: string; status: "paused" | "removed" } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(
    () =>
      supabase.rpc("staff_shop_links", { p_status: null }).then(({ data, error: err }) => {
        if (err) {
          setError(err.message);
          return;
        }
        setError(null);
        setLinks(data as LinkRow[]);
      }),
    [supabase],
  );
  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30_000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function decide(id: string, status: "approved" | "paused" | "removed", why: string | null) {
    setBusy(id);
    setError(null);
    const { error: err } = await supabase.rpc("staff_decide_link", {
      p_link_id: id,
      p_status: status,
      p_appliances: null,
      p_note: why,
    });
    setBusy(null);
    if (err) {
      setError(LINK_ERRORS[err.message] ?? err.message);
      return;
    }
    setAsking(null);
    setNote("");
    await load();
  }

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-[#E3E8EF] bg-white p-5">
      <h2 className="text-xl font-extrabold">Appliance links: experts and shops</h2>
      <p className="text-sm text-[#5E6A7E]">
        An expert gets appliance jobs only after a link to an active workshop is approved here, for appliances both
        repair.
      </p>
      {error ? <p className="text-sm text-[#B3261E]">{error}</p> : null}
      {links === null ? (
        <p className="text-[#5E6A7E]">Loading…</p>
      ) : links.length === 0 ? (
        <p className="text-[#5E6A7E]">No links yet.</p>
      ) : (
        links.map((l) => (
          <article key={l.id} className="rounded-2xl border border-[#E3E8EF] p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-[#EEF2F8] px-3 py-1 text-xs font-bold uppercase">
                {l.status === "pending" ? "Waiting" : l.status === "approved" ? "Linked" : "Paused"}
              </span>
              <b>{l.pro_name}</b>
              <span className="text-sm text-[#5E6A7E]">
                level {l.pro_level} · {l.pro_phone}
              </span>
              <span className="ml-auto text-sm text-[#5E6A7E]">Asked {when(l.requested_at)}</span>
            </div>
            <p className="mt-2 text-sm">
              <b>Shop:</b> {l.shop_name}, {l.shop_address} ({l.shop_status})
            </p>
            <p className="text-sm">
              <b>For:</b> {l.appliances.map((a) => APPLIANCE_LABEL[a] ?? a).join(", ")}
            </p>
            {l.note ? <p className="text-sm text-[#5E6A7E]">Note: {l.note}</p> : null}
            {asking?.id === l.id ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Reason (the expert sees it)"
                  className="min-w-64 flex-1 rounded-xl border border-[#E3E8EF] px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={busy === l.id || note.trim() === ""}
                  onClick={() => decide(l.id, asking.status, note.trim())}
                  className="rounded-full bg-[#B3261E] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                >
                  {asking.status === "paused" ? "Confirm pause" : "Confirm end link"}
                </button>
                <button
                  type="button"
                  onClick={() => setAsking(null)}
                  className="rounded-full border border-[#E3E8EF] px-4 py-2 text-sm font-semibold"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {l.status !== "approved" && l.owner_status && l.owner_status !== "approved" ? (
                  <span className="rounded-full bg-[#FFF3D6] px-4 py-2 text-sm font-semibold text-[#8A6100]">
                    Waiting for the shop owner
                  </span>
                ) : null}
                {l.status !== "approved" && (!l.owner_status || l.owner_status === "approved") ? (
                  <button
                    type="button"
                    disabled={busy === l.id}
                    onClick={() => decide(l.id, "approved", null)}
                    className="rounded-full bg-[#1B7A43] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
                  >
                    Approve
                  </button>
                ) : null}
                {l.status === "approved" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAsking({ id: l.id, status: "paused" });
                      setNote("");
                    }}
                    className="rounded-full border border-[#E3E8EF] px-4 py-2 text-sm font-semibold hover:bg-[#EEF2F8]"
                  >
                    Pause
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setAsking({ id: l.id, status: "removed" });
                    setNote("");
                  }}
                  className="rounded-full border border-[#E3E8EF] px-4 py-2 text-sm font-semibold hover:bg-[#EEF2F8]"
                >
                  End link
                </button>
              </div>
            )}
          </article>
        ))
      )}
    </section>
  );
}

/** How much one appliance can be worth at this shop (rupees). New shops start at 15,000. */
function ValueCap({
  shop,
  onChanged,
}: {
  shop: ShopRow;
  onChanged: () => PromiseLike<void>;
}) {
  const supabase = getSupabase()!;
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(shop.value_cap_paise / 100));
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const rupeesN = Number(value);
    if (!Number.isFinite(rupeesN) || rupeesN < 1000 || rupeesN > 100000) {
      setError("Between 1,000 and 1,00,000 rupees.");
      return;
    }
    const { error: err } = await supabase.rpc("staff_set_shop_cap", {
      p_shop_id: shop.id,
      p_paise: Math.round(rupeesN * 100),
    });
    if (err) {
      setError(err.message);
      return;
    }
    setError(null);
    setEditing(false);
    await onChanged();
  }

  return (
    <p>
      <b>Appliance value cap:</b>{" "}
      {editing ? (
        <span className="inline-flex flex-wrap items-center gap-2">
          <input
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            className="w-28 rounded-xl border border-[#E3E8EF] px-3 py-1"
          />
          <button
            type="button"
            onClick={() => void save()}
            className="rounded-full bg-[#1D3B6F] px-3 py-1 text-xs font-semibold text-white"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="rounded-full border border-[#E3E8EF] px-3 py-1 text-xs"
          >
            Cancel
          </button>
          {error ? <span className="text-[#B3261E]">{error}</span> : null}
        </span>
      ) : (
        <>
          {rupees(shop.value_cap_paise)}{" "}
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="text-xs font-semibold text-[#1D3B6F] underline"
          >
            Change
          </button>
        </>
      )}
    </p>
  );
}
