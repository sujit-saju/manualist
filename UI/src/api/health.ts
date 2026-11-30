import { urls } from "../constants/urls";
import { requestApi } from "./client";

export const healthQueryKeys = { live: ["health", "live"] } as const;

export async function getLiveness(): Promise<boolean> {
  const response = await requestApi(urls.liveness);
  if (!response.ok) throw new Error("Liveness check failed");
  return true;
}
