import type { Metadata } from "next";

import { MaterialsAdmin } from "./MaterialsAdmin";

export const metadata: Metadata = {
  title: "Materials · Fixzeo Ops",
};

export default function MaterialsPage() {
  return <MaterialsAdmin />;
}
