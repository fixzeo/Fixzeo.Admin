import type { Metadata } from "next";

import { SosAdmin } from "./SosAdmin";

export const metadata: Metadata = {
  title: "SOS · Fixzeo Ops",
};

export default function SosPage() {
  return <SosAdmin />;
}
