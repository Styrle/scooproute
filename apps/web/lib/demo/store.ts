import type {
  Favourites,
  FavouriteKind,
  MenuItem,
  ThreadMessage,
  VendorProfile,
} from '@scooproute/db';
import * as fx from './fixtures';
import type { DemoLiveRequest } from './fixtures';

/**
 * Mutable demo state, so a stakeholder clicking through the app sees their
 * changes stick: adding a flavour, editing a price, sending a message, dropping
 * a pin. It is deliberately in-memory and per-instance — there is no database in
 * demo mode — so it resets whenever the server (or a Worker isolate) recycles.
 * That is the intended contract, not a bug to work around: demo mode shows the
 * product, it does not store anyone's data.
 */

interface DemoState {
  profile: VendorProfile;
  menu: MenuItem[];
  favourites: Favourites;
  thread: ThreadMessage[];
  liveRequests: DemoLiveRequest[];
}

/**
 * Parked on `globalThis` rather than in a module-level `let`: `next dev`
 * re-evaluates server modules between requests, which would reset a plain module
 * variable on every click and make every demo edit look like it failed.
 */
interface DemoGlobal {
  __scooprouteDemoState__?: DemoState;
}
const globalStore = globalThis as unknown as DemoGlobal;

function demoState(): DemoState {
  if (!globalStore.__scooprouteDemoState__) {
    globalStore.__scooprouteDemoState__ = {
      profile: fx.demoVendorProfile(),
      menu: fx.demoMenuItems(),
      favourites: fx.demoFavourites(),
      thread: fx.demoThread(),
      liveRequests: fx.demoLiveRequests(),
    };
  }
  return globalStore.__scooprouteDemoState__;
}

/** Drop every demo edit and go back to the shipped fixtures. */
export function resetDemoState(): void {
  globalStore.__scooprouteDemoState__ = undefined;
}

// ------------------------------------------------------------ vendor ----

export function getDemoProfile(): VendorProfile {
  return demoState().profile;
}

export function updateDemoProfile(
  changes: Pick<VendorProfile, 'truckName'> &
    Partial<Pick<VendorProfile, 'businessId' | 'photoUrl' | 'contactPhone'>>,
): VendorProfile {
  const s = demoState();
  s.profile = { ...s.profile, ...changes, updatedAt: new Date() };
  return s.profile;
}

export function setDemoPresence(online: boolean): VendorProfile {
  const s = demoState();
  s.profile = { ...s.profile, isOnline: online, lastSeenAt: new Date(), updatedAt: new Date() };
  return s.profile;
}

export function setDemoVanLocation(location: { lng: number; lat: number }): VendorProfile {
  const s = demoState();
  s.profile = { ...s.profile, location, lastSeenAt: new Date(), updatedAt: new Date() };
  return s.profile;
}

// -------------------------------------------------------------- menu ----

export function getDemoMenu(): MenuItem[] {
  return demoState().menu;
}

export function addDemoMenuItem(name: string, priceCents: number): MenuItem {
  const now = new Date();
  const item: MenuItem = {
    id: crypto.randomUUID(),
    vendorId: fx.DEMO_VENDOR_ID,
    name,
    priceCents,
    inStock: true,
    createdAt: now,
    updatedAt: now,
  };
  demoState().menu.push(item);
  return item;
}

export function updateDemoMenuItem(
  id: string,
  changes: Partial<Pick<MenuItem, 'name' | 'priceCents' | 'inStock'>>,
): MenuItem | null {
  const s = demoState();
  const i = s.menu.findIndex((m) => m.id === id);
  const existing = i === -1 ? undefined : s.menu[i];
  if (!existing) return null;
  const updated: MenuItem = { ...existing, ...changes, updatedAt: new Date() };
  s.menu[i] = updated;
  return updated;
}

export function deleteDemoMenuItem(id: string): string | null {
  const s = demoState();
  const i = s.menu.findIndex((m) => m.id === id);
  if (i === -1) return null;
  s.menu.splice(i, 1);
  return id;
}

// -------------------------------------------------------- favourites ----

export function getDemoFavourites(): Favourites {
  return demoState().favourites;
}

export function addDemoFavourite(kind: FavouriteKind, value: string): void {
  const s = demoState();
  if (kind === 'flavour') {
    if (!s.favourites.flavours.includes(value)) s.favourites.flavours.push(value);
    return;
  }
  if (s.favourites.vendors.some((v) => v.id === value)) return;
  const van = fx.demoOnlineVans().find((v) => v.vendorId === value);
  s.favourites.vendors.push({
    id: value,
    truckName: van?.truckName ?? 'Saved van',
    isOnline: !!van,
  });
}

export function removeDemoFavourite(kind: FavouriteKind, value: string): void {
  const s = demoState();
  if (kind === 'flavour') {
    s.favourites.flavours = s.favourites.flavours.filter((f) => f !== value);
    return;
  }
  s.favourites.vendors = s.favourites.vendors.filter((v) => v.id !== value);
}

// ---------------------------------------------------------- messages ----

export function getDemoThread(): ThreadMessage[] {
  return demoState().thread;
}

export function addDemoMessage(sender: ThreadMessage['sender'], body: string): ThreadMessage {
  const message: ThreadMessage = {
    id: crypto.randomUUID(),
    sender,
    body,
    createdAt: new Date().toISOString(),
    readAt: null,
  };
  demoState().thread.push(message);
  return message;
}

// ---------------------------------------------------------- requests ----

export function getDemoLiveRequests(): DemoLiveRequest[] {
  return demoState().liveRequests;
}

export function addDemoLiveRequest(params: {
  location: { lng: number; lat: number };
  quantity: number;
  flavorNote: string | null;
}): DemoLiveRequest {
  const request: DemoLiveRequest = {
    id: crypto.randomUUID(),
    quantity: params.quantity,
    flavorNote: params.flavorNote,
    status: 'requested',
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 30 * 60_000),
    location: params.location,
  };
  demoState().liveRequests.unshift(request);
  return request;
}

export function cancelDemoLiveRequest(id: string): boolean {
  const s = demoState();
  const before = s.liveRequests.length;
  s.liveRequests = s.liveRequests.filter((r) => r.id !== id);
  return s.liveRequests.length < before;
}
