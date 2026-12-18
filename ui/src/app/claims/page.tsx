import type { Metadata } from "next";

import { ClaimsAdmin } from "./ClaimsAdmin";

export const metadata: Metadata = {
  title: "Claims and cash · Fixzeo Ops",
};

export default function ClaimsPage() {
  return <ClaimsAdmin />;
}
