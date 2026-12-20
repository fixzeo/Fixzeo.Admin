import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#F5F7FB] px-6 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#1D3B6F] text-2xl font-black text-white">
        F
      </span>
      <h1 className="text-4xl font-extrabold tracking-tight text-[#0E1A2E]">
        Fixzeo Ops
      </h1>
      <p className="max-w-md text-[#5E6A7E]">
        Staff dashboard - cases, quotes, pros, rate card, payouts.
      </p>
      <Link
        href="/sos"
        className="rounded-full bg-[#B3261E] px-6 py-3 font-semibold text-white hover:bg-[#8E1E18]"
      >
        SOS: safety alerts
      </Link>
      <Link
        href="/pros"
        className="rounded-full bg-[#1B7A43] px-6 py-3 font-semibold text-white hover:bg-[#145C32]"
      >
        Pros: review and approve
      </Link>
      <Link
        href="/searches"
        className="rounded-full bg-[#B3261E] px-6 py-3 font-semibold text-white hover:bg-[#8E1E18]"
      >
        Failed searches: no expert accepted
      </Link>
      <Link
        href="/multi-day"
        className="rounded-full bg-[#8A6100] px-6 py-3 font-semibold text-white hover:bg-[#6B4B00]"
      >
        Multi-day jobs: late visits and handovers
      </Link>
      <Link
        href="/claims"
        className="rounded-full bg-[#1B7A43] px-6 py-3 font-semibold text-white hover:bg-[#145C32]"
      >
        Claims and cash: warranty follow-up and settlements
      </Link>
      <Link
        href="/workshop"
        className="rounded-full bg-[#8A6100] px-6 py-3 font-semibold text-white hover:bg-[#6B4B00]"
      >
        Workshop orders: appliances at partner shops
      </Link>
      <Link
        href="/shops"
        className="rounded-full bg-[#1D3B6F] px-6 py-3 font-semibold text-white hover:bg-[#13294B]"
      >
        Partner shops: register and verify
      </Link>
      <Link
        href="/materials"
        className="rounded-full bg-[#8A6100] px-6 py-3 font-semibold text-white hover:bg-[#6B4B00]"
      >
        Materials: blocked jobs, local purchases, products
      </Link>
      <Link
        href="/services"
        className="rounded-full bg-[#1D3B6F] px-6 py-3 font-semibold text-white hover:bg-[#13294B]"
      >
        Services: show or hide in the app
      </Link>
    </main>
  );
}
