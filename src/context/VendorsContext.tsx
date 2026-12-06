import React, { createContext, useContext, useCallback, useEffect, useMemo, useState } from 'react';
import { Vendor } from '../types';
import * as vendorsApi from '../api/vendors';
import { useAuth } from './AuthContext';

interface VendorsContextValue {
  vendors: Vendor[];
  loadingVendors: boolean;
  refreshVendors: () => Promise<void>;

  myVendor: Vendor | null;
  loadingMyVendor: boolean;
  refreshMyVendor: () => Promise<void>;
  createMyVendor: (input: vendorsApi.CreateVendorInput) => Promise<Vendor>;
  updateMyVendor: (patch: vendorsApi.VendorPatch) => Promise<void>;
  reenviarSolicitud: () => Promise<void>;
}

const VendorsContext = createContext<VendorsContextValue | undefined>(undefined);

export function VendorsProvider({ children }: { children: React.ReactNode }) {
  const { user, refreshUser } = useAuth();
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loadingVendors, setLoadingVendors] = useState(false);
  const [myVendor, setMyVendor] = useState<Vendor | null>(null);
  const [loadingMyVendor, setLoadingMyVendor] = useState(false);

  const refreshVendors = useCallback(async () => {
    setLoadingVendors(true);
    try {
      const list = await vendorsApi.listVendors();
      setVendors(list);
    } finally {
      setLoadingVendors(false);
    }
  }, []);

  const refreshMyVendor = useCallback(async () => {
    setLoadingMyVendor(true);
    try {
      const vendor = await vendorsApi.getMyVendor();
      setMyVendor(vendor);
    } finally {
      setLoadingMyVendor(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      refreshVendors();
      refreshMyVendor();
    } else {
      setVendors([]);
      setMyVendor(null);
    }
  }, [user?.id, refreshVendors, refreshMyVendor]);

  const createMyVendor = async (input: vendorsApi.CreateVendorInput) => {
    const vendor = await vendorsApi.createVendor(input);
    setMyVendor(vendor);
    await refreshUser(); // el backend ya marcó al usuario como "vendedor"
    return vendor;
  };

  const reenviarSolicitud = async () => {
    setMyVendor(await vendorsApi.reenviarSolicitud());
  };

  const updateMyVendor = async (patch: vendorsApi.VendorPatch) => {
    if (!myVendor) return;
    const updated = await vendorsApi.updateVendor(myVendor.id, patch);
    setMyVendor(updated);
  };

  const value = useMemo(
    () => ({ vendors, loadingVendors, refreshVendors, myVendor, loadingMyVendor, refreshMyVendor, createMyVendor, updateMyVendor, reenviarSolicitud }),
    [vendors, loadingVendors, myVendor, loadingMyVendor, refreshVendors, refreshMyVendor]
  );

  return <VendorsContext.Provider value={value}>{children}</VendorsContext.Provider>;
}

export function useVendors() {
  const ctx = useContext(VendorsContext);
  if (!ctx) throw new Error('useVendors debe usarse dentro de VendorsProvider');
  return ctx;
}
