import { signOut } from '@/auth';
import { Button } from '@scooproute/ui';
import { isDemoMode } from '@/lib/demo/mode';

/**
 * Sign-out form using the Auth.js server action. Hidden in demo mode: there's no
 * session to end, and the demo banner already owns leaving ("Exit demo").
 */
export function SignOutButton() {
  if (isDemoMode()) return null;

  return (
    <form
      action={async () => {
        'use server';
        await signOut({ redirectTo: '/' });
      }}
    >
      <Button type="submit" variant="ghost" size="sm">
        Sign out
      </Button>
    </form>
  );
}
