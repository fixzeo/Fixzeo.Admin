import type { Metadata } from "next";

import { WorkshopAdmin } from "./WorkshopAdmin";

export const metadata: Metadata = {
  title: "Workshop orders · Fixzeo Ops",
};

export default function WorkshopPage() {
  return <WorkshopAdmin />;
}
