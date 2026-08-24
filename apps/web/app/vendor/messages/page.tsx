import { requireRole } from '@/lib/auth';
import { listVendorConversations, type Conversation } from '@scooproute/db';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { MessagesClient } from '@/components/MessagesClient';
import { isDemoMode } from '@/lib/demo/mode';
import { demoVendorConversations } from '@/lib/demo/fixtures';

export const dynamic = 'force-dynamic';

/** t39 — vendor messaging surface. */
export default async function VendorMessagesPage() {
  const user = await requireRole('vendor');

  let selfId: string | null = null;
  let conversations: Conversation[] = [];
  if (user.email) {
    try {
      const ctx = await getVendorContextByEmail(user.email);
      if (ctx?.profile) {
        selfId = ctx.profile.id;
        conversations = isDemoMode()
          ? demoVendorConversations()
          : await listVendorConversations(ctx.profile.id);
      }
    } catch {
      // DB unreachable in dev.
    }
  }

  return (
    <div className="flex flex-col gap-md p-margin-mobile md:p-margin-desktop">
      <header>
        <h1 className="font-heading text-headline-lg text-on-background">Messages</h1>
        <p className="mt-1 text-body-md text-on-surface-variant">
          Chat with customers in zones you&apos;ve accepted · /vendor/messages
        </p>
      </header>
      {selfId ? (
        <MessagesClient role="vendor" selfId={selfId} conversations={conversations} />
      ) : (
        <p className="text-body-md text-on-surface-variant">
          Create a vendor profile to message customers.
        </p>
      )}
    </div>
  );
}
