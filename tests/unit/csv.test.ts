import { describe, expect, it } from 'vitest';
import { csvCell } from '../../apps/web/lib/csv';

describe('csvCell (RFC 4180)', () => {
  it('leaves plain fields untouched', () => {
    expect(csvCell('vanilla')).toBe('vanilla');
    expect(csvCell('paid')).toBe('paid');
  });

  it('renders numbers as bare strings', () => {
    expect(csvCell(42)).toBe('42');
    expect(csvCell(0)).toBe('0');
  });

  it('quotes fields containing a comma', () => {
    expect(csvCell('vanilla, chocolate')).toBe('"vanilla, chocolate"');
  });

  it('quotes fields containing a newline', () => {
    expect(csvCell('line one\nline two')).toBe('"line one\nline two"');
  });

  it('quotes and doubles embedded double quotes', () => {
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    // A lone quote with no comma/newline still needs quoting + doubling.
    expect(csvCell('"')).toBe('""""');
  });

  it('does not quote when no special characters are present', () => {
    expect(csvCell("o'connor")).toBe("o'connor");
    expect(csvCell('a-b_c')).toBe('a-b_c');
  });
});
