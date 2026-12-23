import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// null when the keys aren't set. The app still works, just without accounts.
export const supabase = url && key ? createClient(url, key) : null;
