import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

console.log("Supabase URL configurada:", Boolean(url));
console.log("Supabase KEY configurada:", Boolean(key));

export const supabase =
  url && key
    ? createClient(url, key)
    : null;