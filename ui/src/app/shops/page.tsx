import type { Metadata } from "next";

import { ShopsAdmin } from "./ShopsAdmin";

export const metadata: Metadata = {
  title: "Partner shops · Fixzeo Ops",
};

export default function ShopsPage() {
  return <ShopsAdmin />;
}
