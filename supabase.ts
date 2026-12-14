import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://fcclarwfsrcmniycnilx.supabase.co';

const supabaseKey = 'sb_publishable_dP8VHLJLFjHtiL-DkVWpqQ_1E5wFTCy';

export const supabase = createClient(
  supabaseUrl,
  supabaseKey
);
