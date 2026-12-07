import { redirect } from 'next/navigation';

export default function PhoneSignIn() {
  redirect('/?signin=1');
}
