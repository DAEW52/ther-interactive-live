import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://stieblxethqfepwoihfi.supabase.co'; 
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0aWVibHhldGhxZmVwd29paGZpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg1ODA5MzgsImV4cCI6MjA5NDE1NjkzOH0.r2t1KiLJyWn4349LMWge-fO-Sfucm_7Mhs56CSdrZks';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);