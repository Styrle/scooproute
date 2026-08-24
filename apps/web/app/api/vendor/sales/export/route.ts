import { NextResponse } from 'next/server';
import { getVendorSalesReport } from '@scooproute/db';
import { getSession } from '@/lib/auth';
import { csvCell } from '@/lib/csv';
import { getVendorContextByEmail } from '@/lib/vendor/profile';
import { isDemoMode } from '@/lib/demo/mode';
import { demoSalesReport } from '@/lib/demo/fixtures';

export const runtime = 'nodejs';

function parseDate(v: string | null): Date | undefined {
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/**
 * t46 — download a vendor's sales as CSV: one row per paid/fulfilled/refunded
 * order with its flavour note, quantity, amount and status. Optional `from`/`to`
 * (ISO dates) bound the export. Vendor-scoped via the session.
 */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (session.user.role !== 'vendor') {
    return NextResponse.json({ error: 'Vendors only' }, { status: 403 });
  }

  const ctx = await getVendorContextByEmail(session.user.email);
  if (!ctx?.profile) return NextResponse.json({ error: 'No vendor profile.' }, { status: 404 });

  const url = new URL(req.url);
  const report = isDemoMode()
    ? demoSalesReport()
    : await getVendorSalesReport(ctx.profile.id, {
        from: parseDate(url.searchParams.get('from')),
        to: parseDate(url.searchParams.get('to')),
      });

  const header = ['order_id', 'created_at', 'flavour', 'quantity', 'amount', 'currency', 'status'];
  const lines = [header.join(',')];
  for (const r of report.rows) {
    lines.push(
      [
        csvCell(r.orderId),
        csvCell(r.createdAt),
        csvCell(r.flavorNote ?? ''),
        csvCell(r.quantity),
        csvCell((r.amountCents / 100).toFixed(2)),
        csvCell(r.currency.toUpperCase()),
        csvCell(r.status),
      ].join(','),
    );
  }
  const csv = lines.join('\r\n');
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="scooproute-sales-${stamp}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
