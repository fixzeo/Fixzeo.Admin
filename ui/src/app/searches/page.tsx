import type { Metadata } from "next";

import { SearchesAdmin } from "./SearchesAdmin";

export const metadata: Metadata = {
  title: "Failed searches · Fixzeo Ops",
};

export default function SearchesPage() {
  return <SearchesAdmin />;
}
