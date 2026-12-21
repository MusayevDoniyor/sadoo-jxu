import type { Metadata } from 'next';
import { getSiteDict } from '../../../lib/site-lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteDict()).t.meta.signin };
}

export default function SignInLayout({ children }: { children: React.ReactNode }) {
  return children;
}
