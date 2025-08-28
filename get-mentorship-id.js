const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function getMentorshipId() {
  try {
    const { data: bookings, error } = await supabase
      .from('mentorship_bookings')
      .select('booking_id, payment_status, user_id')
      .limit(1);

    if (error) {
      console.error('Error fetching mentorship bookings:', error);
      return;
    }

    if (bookings && bookings.length > 0) {
      console.log('Found mentorship booking:');
      console.log('ID:', bookings[0].booking_id);
      console.log('Status:', bookings[0].payment_status);
      console.log('User ID:', bookings[0].user_id);
    } else {
      console.log('No mentorship bookings found');
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

getMentorshipId();