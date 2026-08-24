import Link from 'next/link';
import { Button, Card, CardTitle, CardDescription } from '@scooproute/ui';
import { getSession } from '@/lib/auth';
import { getUserIdByEmail } from '@/lib/users';
import { getReceiptBySessionForCustomer, type Receipt } from '@scooproute/db';
import { EmptyState } from '@/components/EmptyState';
import { ReceiptList } from '@/components/customer/ReceiptList';
import { isDemoMode } from '@/lib/demo/mode';
import { demoReceipts } from '@/lib/demo/fixtures';

export const dynamic = 'force-dynamic';

/**
 * t43/t44/t47 — Checkout return + confirmation. Looks up the order by Stripe
 * session and shows the receipt. The webhook is the source of truth for "paid";
 * if it hasn't landed yet the receipt shows "Confirming" and the customer can
 * check History shortly.
 */
export default async function OrderSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id: sessionId } = await searchParams;
  let receipt: Receipt | null = null;

  if (isDemoMode()) {
    receipt = demoReceipts()[0] ?? null;
  } else if (sessionId) {
    const session = await getSession();
    if (session?.user?.email) {
      try {
        const customerId = await getUserIdByEmail(session.user.email);
        if (customerId) receipt = await getReceiptBySessionForCustomer(sessionId, customerId);
      } catch {
        /* fall through to generic confirmation */
      }
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-md px-margin-mobile py-md">
      <EmptyState
        emoji="✅"
        title="Payment received!"
        description="Your scoop order is confirmed. Head to the van when it arrives — you’ll see it on the map."
      />

      {receipt && (
        <Card>
          <CardTitle>Receipt</CardTitle>
          <CardDescription className="mb-md">
            {receipt.status === 'pending'
              ? 'Confirming your payment — this can take a few seconds.'
              : 'Saved to your History for safe keeping.'}
          </CardDescription>
          <ReceiptList receipts={[receipt]} />
        </Card>
      )}

      <div className="flex gap-sm">
        <Link href="/history" className="flex-1">
          <Button variant="outline" size="sm" fullWidth>
            View receipts
          </Button>
        </Link>
        <Link href="/map" className="flex-1">
          <Button size="sm" fullWidth>
            Back to map
          </Button>
        </Link>
      </div>
    </main>
  );
}
