import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { authCookie, getAccount } from '../../lib/auth-proxy.mjs';

export default async function AcademyLayout({ children }) {
  const token = (await cookies()).get(authCookie)?.value;
  const account = await getAccount(token);
  if (!account) redirect('/?signin=1');
  if (!account.academyAccess) redirect('/pricing?access=required');
  return children;
}
