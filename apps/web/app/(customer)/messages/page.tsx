import { eq } from 'drizzle-orm';
import { requireRole } from '@/lib/auth';
import { db, users, listCustomerConversations, type Conversation } from '@scooproute/db';
import { MessagesClient } from '@/components/MessagesClient';
import { PushOptIn } from '@/components/PushOptIn';

export const dynamic = 'force-dynamic';

/** t39 — customer messaging; t38 push opt-in. */
export default async function MessagesPage() {
  const user = await requireRole('customer');

  let selfId: string | null = null;
  let conversations: Conversation[] = [];
  if (user.email) {
    try {
      const dbUser = await db.query.users.findFirst({ where: eq(users.email, user.email) });
      if (dbUser) {
        selfId = dbUser.id;
        conversations = await listCustomerConversations(dbUser.id);
      }
    } catch {
      // DB unreachable in dev — render the shell with no conversations.
    }
  }

  return (
    <main className="flex flex-col gap-md px-margin-mobile py-md">
      <h1 className="font-heading text-headline-lg-mobile text-on-background">Messages</h1>
      <PushOptIn />
      {selfId ? (
        <MessagesClient role="customer" selfId={selfId} conversations={conversations} />
      ) : (
        <p className="text-body-md text-on-surface-variant">Sign in to see your messages.</p>
      )}
    </main>
  );
}
