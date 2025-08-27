// scripts/clearTestData.js
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * Clear all test data from the database
 * This will delete data in the correct order to avoid foreign key constraints
 */
async function clearTestData() {
  try {
    console.log('🧹 Clearing test data from database...');
    console.log('=' .repeat(50));
    
    // Delete in reverse order of dependencies
    const tables = [
      'mentorship_bookings',
      'mentorship_slots', 
      'submissions',
      'assignment_submissions',
      'quiz_attempts',
      'enrollments',
      'payments',
      'subscriptions',
      'podcast_likes',
      'podcasts',
      'assignments',
      'quizzes',
      'chapters',
      'courses',
      'instructors',
      'categories',
      'user_badges'
    ];
    
    for (const table of tables) {
      try {
        const { error } = await supabase
          .from(table)
          .delete()
          .neq('created_at', '1900-01-01'); // Delete all records
        
        if (error && error.code !== 'PGRST116') { // PGRST116 is 'No rows found'
          console.log(`   ⚠️  Warning clearing ${table}: ${error.message}`);
        } else {
          console.log(`   ✅ Cleared ${table}`);
        }
      } catch (error) {
        console.log(`   ⚠️  Warning clearing ${table}: ${error.message}`);
      }
    }
    
    // Keep admin user but delete test users
    const { error: userError } = await supabase
      .from('users')
      .delete()
      .neq('email', 'admin@detailersuniversity.com');
    
    if (userError && userError.code !== 'PGRST116') {
      console.log(`   ⚠️  Warning clearing test users: ${userError.message}`);
    } else {
      console.log(`   ✅ Cleared test users (kept admin)`);
    }
    
    console.log('\n🎉 Test data cleared successfully!');
    console.log('✅ Ready for fresh data seeding!');
    
  } catch (error) {
    console.error('❌ Error clearing test data:', error);
    process.exit(1);
  }
}

// Run the clear function
clearTestData();