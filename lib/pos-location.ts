import { cache } from "react";
import { cookies } from "next/headers";
import { getStoreLocation, getStoreLocationById } from "@/lib/locations";

/** The branch a counter session is working at (falls back to the default). */
export const getPosLocation = cache(async () => {
  const store = await cookies();
  const id = store.get("pos_branch")?.value;
  if (!id) return getStoreLocation();
  return getStoreLocationById(id);
});
