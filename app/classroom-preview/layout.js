import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { authCookie, getAccount } from '../../lib/auth-proxy.mjs';

export const metadata = { robots: { index: false, follow: false } };

export default async function ClassroomPreviewLayout({ children }) {
  const account = await getAccount((await cookies()).get(authCookie)?.value);
  if (!account) redirect('/?signin=1&from=classroom-preview');
  if (account.allowed === false) redirect('/pricing');
  return children;
}
