import type { Metadata } from "next";

import { ProsAdmin } from "./ProsAdmin";

export const metadata: Metadata = {
  title: "Pros · Fixzeo Ops",
};

export default function ProsPage() {
  return <ProsAdmin />;
}
