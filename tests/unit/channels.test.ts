import { describe, expect, it } from 'vitest';
import { channels } from '../../packages/realtime/src/channels';

describe('realtime channel names', () => {
  it('builds stable, documented names for the same inputs', () => {
    expect(channels.vanLocation('v1')).toBe('van:v1:location');
    expect(channels.customer('c1')).toBe('customer:c1');
    expect(channels.conversation('c1', 'v1')).toBe('convo:c1:v1');
    expect(channels.demandZone('z1')).toBe('demand:zone:z1');
    expect(channels.demandFeed()).toBe('demand:feed');
  });

  it('is deterministic — same input, same channel', () => {
    expect(channels.vanLocation('abc')).toBe(channels.vanLocation('abc'));
    expect(channels.conversation('c1', 'v1')).toBe(channels.conversation('c1', 'v1'));
  });

  it('keeps a conversation name identical for both parties (fixed arg order)', () => {
    // Callers always pass (customerId, vendorId); the pair maps to one name.
    expect(channels.conversation('cust-7', 'vend-3')).toBe('convo:cust-7:vend-3');
  });

  it('does not collide across channel types that share an id', () => {
    const id = 'shared';
    const names = [
      channels.vanLocation(id),
      channels.customer(id),
      channels.demandZone(id),
      channels.conversation(id, id),
      channels.demandFeed(),
    ];
    expect(new Set(names).size).toBe(names.length);
  });

  it('does not collide for different ids of the same type', () => {
    expect(channels.vanLocation('a')).not.toBe(channels.vanLocation('b'));
    expect(channels.conversation('a', 'b')).not.toBe(channels.conversation('b', 'a'));
  });
});
