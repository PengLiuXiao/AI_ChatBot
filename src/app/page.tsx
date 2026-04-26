import { redirect } from 'next/navigation';

import { getSessionUserFromCookies } from '@/lib/auth/current-user';

export default async function HomePage() {
  const user = await getSessionUserFromCookies();

  redirect(user ? '/workspace' : '/login');
}
