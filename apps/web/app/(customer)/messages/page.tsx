import { requireRole } from '@/lib/auth';
import { getUserIdByEmail } from '@/lib/users';
import { listCustomerConversations, type Conversation } from '@scooproute/db';
import { MessagesClient } from '@/components/MessagesClient';
import { PushOptIn } from '@/components/PushOptIn';
import { isDemoMode } from '@/lib/demo/mode';
import { DEMO_CUSTOMER_ID, demoCustomerConversations } from '@/lib/demo/fixtures';

export const dynamic = 'force-dynamic';

/** t39 — customer messaging; t38 push opt-in. */
export default async function MessagesPage() {
  const user = await requireRole('customer');

  let selfId: string | null = null;
  let conversations: Conversation[] = [];
  if (isDemoMode()) {
    selfId = DEMO_CUSTOMER_ID;
    conversations = demoCustomerConversations();
  } else if (user.email) {
    try {
      const customerId = await getUserIdByEmail(user.email);
      if (customerId) {
        selfId = customerId;
        conversations = await listCustomerConversations(customerId);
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
