'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

interface VendorShiftValue {
  online: boolean;
  setOnline: (v: boolean) => void;
  hasProfile: boolean;
  vendorId: string | null;
}

const VendorShiftContext = createContext<VendorShiftValue>({
  online: false,
  setOnline: () => {},
  hasProfile: false,
  vendorId: null,
});

export function VendorShiftProvider({
  initialOnline,
  hasProfile,
  vendorId,
  children,
}: {
  initialOnline: boolean;
  hasProfile: boolean;
  vendorId: string | null;
  children: ReactNode;
}) {
  const [online, setOnline] = useState(initialOnline);
  return (
    <VendorShiftContext.Provider value={{ online, setOnline, hasProfile, vendorId }}>
      {children}
    </VendorShiftContext.Provider>
  );
}

export function useVendorShift() {
  return useContext(VendorShiftContext);
}
