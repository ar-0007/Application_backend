// Add rejection_reason column directly to mentorship_bookings table
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function addRejectionColumn() {
  try {
    console.log('Adding rejection_reason column to mentorship_bookings table...');
    
    // Use Supabase's SQL execution capability
    const { data, error } = await supabase.rpc('exec_sql', {
      sql_query: 'ALTER TABLE mentorship_bookings ADD COLUMN IF NOT EXISTS rejection_reason TEXT;'
    });
    
    if (error) {
      console.error('Error adding column via RPC:', error);
      
      // Try alternative approach - direct query
      console.log('Trying alternative approach...');
      const { error: altError } = await supabase
        .from('mentorship_bookings')
        .select('rejection_reason')
        .limit(1);
      
      if (altError && altError.message.includes('rejection_reason')) {
        console.log('❌ Column does not exist and cannot be added via this method');
        console.log('Please add the column manually in Supabase SQL Editor:');
        console.log('ALTER TABLE mentorship_bookings ADD COLUMN rejection_reason TEXT;');
      } else {
        console.log('✅ Column may already exist or was added successfully');
      }
    } else {
      console.log('✅ Column added successfully via RPC');
    }
    
    // Verify the column was added
    console.log('\nVerifying column addition...');
    const { data: testData, error: testError } = await supabase
      .from('mentorship_bookings')
      .select('*')
      .limit(1);
    
    if (testData && testData.length > 0) {
      console.log('Available columns after addition:', Object.keys(testData[0]));
      console.log('Has rejection_reason column:', 'rejection_reason' in testData[0]);
    } else {
      console.log('No data to verify columns');
    }
    
  } catch (error) {
    console.error('Error:', error);
  }
}

addRejectionColumn();