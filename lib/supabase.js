import { createClient } from '@supabase/supabase-js';

const url = 'https://zkmjskevweihombzjcev.supabase.co';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InprbWpza2V2d2VpaG9tYnpqY2V2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxMDEzNjgsImV4cCI6MjExMjY3NzM2OH0.HSZ22W9N9mvDgp_PLjCEPtxDziSDDvaTkd75xt50XZQ';

export const supabase = createClient(url, anonKey);