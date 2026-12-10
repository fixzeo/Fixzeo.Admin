import type { Metadata } from "next";

import { MultiDayAdmin } from "./MultiDayAdmin";

export const metadata: Metadata = {
  title: "Multi-day jobs · Fixzeo Ops",
};

export default function MultiDayPage() {
  return <MultiDayAdmin />;
}
