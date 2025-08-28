// Check if rejection_reason column exists in mentorship_bookings table
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkSchema() {
  try {
    console.log('Checking mentorship_bookings table schema...');
    
    // Try to select from the table to see available columns
    const { data, error } = await supabase
      .from('mentorship_bookings')
      .select('*')
      .limit(1);
    
    if (error) {
      console.error('Error querying table:', error);
      return;
    }
    
    if (data && data.length > 0) {
      console.log('Available columns:', Object.keys(data[0]));
      console.log('Has rejection_reason column:', 'rejection_reason' in data[0]);
    } else {
      console.log('No data in table, trying to insert a test record to check schema...');
      
      // Try to insert with rejection_reason to test if column exists
      const { error: insertError } = await supabase
        .from('mentorship_bookings')
        .insert({
          slot_id: '00000000-0000-0000-0000-000000000000',
          user_id: '00000000-0000-0000-0000-000000000000',
          rejection_reason: 'test'
        });
      
      if (insertError) {
        console.log('Insert test result:', insertError.message);
        if (insertError.message.includes('rejection_reason')) {
          console.log('❌ rejection_reason column does not exist');
        } else {
          console.log('✅ rejection_reason column exists (other error occurred)');
        }
      } else {
        console.log('✅ rejection_reason column exists');
        // Clean up test record
        await supabase
          .from('mentorship_bookings')
          .delete()
          .eq('slot_id', '00000000-0000-0000-0000-000000000000');
      }
    }
    
  } catch (error) {
    console.error('Error checking schema:', error);
  }
}

checkSchema();