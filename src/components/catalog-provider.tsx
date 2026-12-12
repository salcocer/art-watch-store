"use client";

import { createContext, useContext, useMemo } from "react";
import { catalogFrom, type Catalog, type CatalogData } from "@/lib/catalog";
import { STORE, type StoreSettings } from "@/lib/store";

const CatalogContext = createContext<Catalog>(catalogFrom({ products: [], collections: [] }));
const SettingsContext = createContext<StoreSettings>(STORE);

/** Gives client components the published catalog and store settings, loaded by the layout. */
export function CatalogProvider({ data, settings, children }: { data: CatalogData; settings: StoreSettings; children: React.ReactNode }) {
  const catalog = useMemo(() => catalogFrom(data), [data]);
  return (
    <CatalogContext value={catalog}>
      <SettingsContext value={settings}>{children}</SettingsContext>
    </CatalogContext>
  );
}

export const useCatalog = () => useContext(CatalogContext);
export const useStoreSettings = () => useContext(SettingsContext);
