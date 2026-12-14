import type { SupplierDriver, SupplierDriverId } from "../types";
import { catalogueDriver } from "./catalogue";
import { mobileSentrixDriver } from "./mobilesentrix";

const DRIVERS: Record<SupplierDriverId, SupplierDriver> = {
  mobilesentrix: mobileSentrixDriver,
  // Injured Gadgets publishes no API or feed: a price list and email orders.
  injuredgadgets: catalogueDriver("injuredgadgets"),
  generic: catalogueDriver("generic"),
};

export function driverFor(id: string): SupplierDriver {
  return DRIVERS[id as SupplierDriverId] ?? DRIVERS.generic;
}
