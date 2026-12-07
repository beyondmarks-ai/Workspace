import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { authCookie, getAccount } from '../../lib/auth-proxy.mjs';
import AdminConsole from './console';
import './godmode.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Godmode | Beyond Marks Online', robots: { index: false, follow: false } };

export default async function GodmodePage() {
  const account = await getAccount((await cookies()).get(authCookie)?.value);
  if (!account) redirect('/?signin=1&from=godmode');
  if (account.email !== 'contact@beyondmarks.ai') notFound();
  return <AdminConsole />;
}
