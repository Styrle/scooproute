import { requireRole } from '@/lib/auth';
import { getUserIdByEmail } from '@/lib/users';
import {
  getCustomerRequestHistory,
  getCustomerReceipts,
  type RequestHistoryItem,
  type Receipt,
} from '@scooproute/db';
import { SignOutButton } from '@/components/SignOutButton';
import { EmptyState } from '@/components/EmptyState';
import { ReceiptList } from '@/components/customer/ReceiptList';
import { CancelRequest } from '@/components/customer/CancelRequest';
import { isDemoMode } from '@/lib/demo/mode';
import { demoReceipts, demoRequestHistory } from '@/lib/demo/fixtures';

export const dynamic = 'force-dynamic';

// Friendly label + accent per request outcome (t20).
const STATUS: Record<RequestHistoryItem['status'], { label: string; cls: string }> = {
  requested: { label: 'Live', cls: 'bg-primary/10 text-primary' },
  matched: { label: 'Van coming', cls: 'bg-secondary-container text-on-secondary-container' },
  fulfilled: { label: 'Served', cls: 'bg-error/10 text-error' },
  expired: { label: 'Expired', cls: 'bg-surface-container-high text-on-surface-variant' },
  cancelled: { label: 'Cancelled', cls: 'bg-surface-container-high text-on-surface-variant' },
};

function ago(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default async function HistoryPage() {
  const user = await requireRole('customer');

  let history: RequestHistoryItem[] = [];
  let receipts: Receipt[] = [];
  let dbError = false;
  if (isDemoMode()) {
    history = demoRequestHistory();
    receipts = demoReceipts();
  } else if (user.email) {
    try {
      const customerId = await getUserIdByEmail(user.email);
      if (customerId) {
        [history, receipts] = await Promise.all([
          getCustomerRequestHistory(customerId),
          getCustomerReceipts(customerId),
        ]);
      }
    } catch {
      dbError = true;
    }
  }

  return (
    <main className="flex flex-col gap-md px-margin-mobile py-md">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-headline-lg-mobile text-on-background">History</h1>
        <SignOutButton />
      </div>

      {dbError ? (
        <EmptyState
          tone="error"
          emoji="🌧️"
          title="Couldn’t load your history"
          description="We couldn’t reach the server just now. Pull to refresh or try again in a moment."
        />
      ) : (
        <>
          {receipts.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="font-heading text-headline-md text-on-surface">Your orders</h2>
              <ReceiptList receipts={receipts} />
            </section>
          )}

          <section className="flex flex-col gap-2">
            <h2 className="font-heading text-headline-md text-on-surface">Requests</h2>
            {history.length === 0 ? (
              <EmptyState
                title="No requests yet"
                description="Drop a pin on the map to request a scoop — your past requests will show up here."
              />
            ) : (
              <ul className="flex flex-col gap-2">
                {history.map((r) => {
                  const s = STATUS[r.status];
                  return (
                    <li
                      key={r.id}
                      className="flex items-center gap-3 rounded-2xl bg-surface-container-lowest px-3 py-3"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 font-heading text-label-md font-bold text-primary">
                        {r.quantity}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-body-md text-on-surface">
                          {r.flavorNote ?? `${r.quantity} ${r.quantity === 1 ? 'scoop' : 'scoops'}`}
                        </p>
                        <p className="text-label-sm text-on-surface-variant">{ago(r.createdAt)}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-label-sm font-semibold ${s.cls}`}
                      >
                        {s.label}
                      </span>
                      {(r.status === 'requested' || r.status === 'matched') && (
                        <CancelRequest requestId={r.id} />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
