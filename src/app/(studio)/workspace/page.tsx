import { redirect } from 'next/navigation';

import { WorkspaceShell } from '@/components/workspace/workspace-shell';
import { getSessionUserFromCookies } from '@/lib/auth/current-user';

export default async function WorkspacePage() {
  const user = await getSessionUserFromCookies();

  if (!user) {
    redirect('/login');
  }

  return <WorkspaceShell currentUser={user} />;
}
