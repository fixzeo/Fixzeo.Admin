import type { Metadata } from 'next';

import { ServicesAdmin } from './ServicesAdmin';

export const metadata: Metadata = {
  title: 'Services · Fixzeo Ops',
};

export default function ServicesPage() {
  return <ServicesAdmin />;
}
