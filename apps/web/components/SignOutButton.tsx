import { signOut } from '@/auth';
import { Button } from '@scooproute/ui';

/** Sign-out form using the Auth.js server action. */
export function SignOutButton() {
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
