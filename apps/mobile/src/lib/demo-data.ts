import { seedDemoData as seed, type DemoSeedClient } from '@betoniq/calculations';

import { requireSupabase } from '@/lib/supabase';

/** Fills a freshly created demo company; the shared seeder lives in @betoniq/calculations. */
export function seedDemoData(companyId: string, onProgress?: (done: number, total: number) => void): Promise<void> {
  return seed(requireSupabase() as unknown as DemoSeedClient, companyId, onProgress);
}