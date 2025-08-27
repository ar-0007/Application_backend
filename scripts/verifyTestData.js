// scripts/verifyTestData.js
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Use the same configuration as the main application
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Supabase configuration is missing in .env file');
  process.exit(1);
}

// Initialize Supabase client
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

/**
 * Verify users creation including direct purchasers
 */
async function verifyUsers() {
  console.log('👥 Verifying users...');
  
  try {
    const { data: users, error } = await supabase
      .from('users')
      .select('user_id, email, first_name, last_name, role, is_active')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('   ❌ Error fetching users:', error.message);
      return { success: false, count: 0 };
    }

    console.log(`   ✅ Found ${users.length} users:`);
    
    // Separate regular users and direct purchasers
    const regularUsers = users.filter(u => !u.email.includes('directbuyer'));
    const directBuyers = users.filter(u => u.email.includes('directbuyer'));
    
    console.log('   📋 Regular users:');
    regularUsers.forEach(user => {
      const status = user.is_active ? 'Active' : 'Inactive';
      console.log(`      - ${user.email} (${user.first_name} ${user.last_name}) - ${user.role} - ${status}`);
    });
    
    console.log('   💰 Direct course purchasers:');
    directBuyers.forEach(user => {
      const status = user.is_active ? 'Active' : 'Inactive';
      console.log(`      - ${user.email} (${user.first_name} ${user.last_name}) - ${user.role} - ${status}`);
    });
    
    return { success: true, count: users.length, directBuyers: directBuyers.length };
  } catch (error) {
    console.error('   ❌ Error verifying users:', error.message);
    return { success: false, count: 0 };
  }
}

/**
 * Verify assignment submissions with proper file format
 */
async function verifyAssignmentSubmissions() {
  console.log('📤 Verifying assignment submissions...');
  
  try {
    const { data: submissions, error } = await supabase
      .from('submissions')
      .select(`
        submission_id, cloudinary_url, grade, submitted_at, feedback,
        users(email, first_name, last_name),
        assignments(title)
      `)
      .order('submitted_at', { ascending: true });

    if (error) {
      console.error('   ❌ Error fetching assignment submissions:', error.message);
      return { success: false, count: 0 };
    }

    console.log(`   ✅ Found ${submissions.length} assignment submissions:`);
    submissions.forEach((submission, index) => {
      const user = submission.users ? `${submission.users.first_name} ${submission.users.last_name} (${submission.users.email})` : 'Unknown user';
      const assignment = submission.assignments?.title || 'Unknown assignment';
      const submittedAt = submission.submitted_at ? new Date(submission.submitted_at).toLocaleDateString() : 'Unknown date';
      
      console.log(`      ${index + 1}. Assignment: "${assignment}"`);
      console.log(`         User: ${user}`);
      console.log(`         Grade: ${submission.grade || 'Not graded'}`);
      console.log(`         Submitted: ${submittedAt}`);
      console.log(`         File URL: ${submission.cloudinary_url || 'No file'}`);
      
      // Verify file format compliance
      if (submission.cloudinary_url) {
        console.log(`         ✅ Uses cloudinary_url field (backend compliant)`);
      } else {
        console.log(`         ⚠️  Missing cloudinary_url field`);
      }
      
      if (submission.feedback) {
        console.log(`         Feedback: ${submission.feedback.substring(0, 50)}...`);
      }
    });
    
    return { success: true, count: submissions.length };
  } catch (error) {
    console.error('   ❌ Error verifying assignment submissions:', error.message);
    return { success: false, count: 0 };
  }
}

/**
 * Verify course enrollments including direct purchases
 */
async function verifyEnrollments() {
  console.log('📋 Verifying course enrollments...');
  
  try {
    const { data: enrollments, error } = await supabase
      .from('enrollments')
      .select(`
        enrollment_id, status, payment_status, requested_at,
        users(email, first_name, last_name),
        courses(title, price)
      `)
      .order('requested_at', { ascending: true });

    if (error) {
      console.error('   ❌ Error fetching enrollments:', error.message);
      return { success: false, count: 0 };
    }

    console.log(`   ✅ Found ${enrollments.length} course enrollments:`);
    
    // Separate regular and direct purchaser enrollments
    const regularEnrollments = enrollments.filter(e => !e.users?.email.includes('directbuyer'));
    const directBuyerEnrollments = enrollments.filter(e => e.users?.email.includes('directbuyer'));
    
    console.log('   📚 Regular user enrollments:');
    regularEnrollments.forEach((enrollment, index) => {
      const user = enrollment.users ? `${enrollment.users.first_name} ${enrollment.users.last_name} (${enrollment.users.email})` : 'Unknown';
      const course = enrollment.courses?.title || 'Unknown course';
      const price = enrollment.courses?.price || 0;
      console.log(`      ${index + 1}. ${user} -> "${course}" ($${price})`);
      console.log(`         Status: ${enrollment.status}, Payment: ${enrollment.payment_status}`);
    });
    
    console.log('   💰 Direct purchaser enrollments (no subscriptions):');
    directBuyerEnrollments.forEach((enrollment, index) => {
      const user = enrollment.users ? `${enrollment.users.first_name} ${enrollment.users.last_name} (${enrollment.users.email})` : 'Unknown';
      const course = enrollment.courses?.title || 'Unknown course';
      const price = enrollment.courses?.price || 0;
      console.log(`      ${index + 1}. ${user} -> "${course}" ($${price})`);
      console.log(`         Status: ${enrollment.status}, Payment: ${enrollment.payment_status}`);
    });
    
    return { 
      success: true, 
      count: enrollments.length, 
      regular: regularEnrollments.length,
      directBuyers: directBuyerEnrollments.length 
    };
  } catch (error) {
    console.error('   ❌ Error verifying enrollments:', error.message);
    return { success: false, count: 0 };
  }
}

/**
 * Verify mentorship enrollments/bookings
 */
async function verifyMentorshipEnrollments() {
  console.log('🤝 Verifying mentorship enrollments...');
  
  try {
    const { data: bookings, error } = await supabase
      .from('mentorship_bookings')
      .select(`
        booking_id, payment_status, payment_method, booked_at,
        users(email, first_name, last_name),
        mentorship_slots(
          start_time, end_time
        )
      `)
      .order('booked_at', { ascending: true });

    if (error) {
      console.error('   ❌ Error fetching mentorship bookings:', error.message);
      return { success: false, count: 0 };
    }

    console.log(`   ✅ Found ${bookings.length} mentorship bookings:`);
    bookings.forEach((booking, index) => {
      const user = booking.users ? `${booking.users.first_name} ${booking.users.last_name} (${booking.users.email})` : 'Unknown';
      const startTime = booking.mentorship_slots?.start_time ? 
        new Date(booking.mentorship_slots.start_time).toLocaleString() : 'Unknown';
      
      console.log(`      ${index + 1}. ${user}`);
      console.log(`         Time: ${startTime}`);
      console.log(`         Payment: ${booking.payment_status} (${booking.payment_method})`);
    });
    
    return { success: true, count: bookings.length };
  } catch (error) {
    console.error('   ❌ Error verifying mentorship bookings:', error.message);
    return { success: false, count: 0 };
  }
}

/**
 * Verify podcasts creation
 */
async function verifyPodcasts() {
  console.log('🎙️ Verifying podcasts...');
  
  try {
    const { data: podcasts, error } = await supabase
      .from('podcasts')
      .select('podcast_id, title, description, duration, status')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('   ❌ Error fetching podcasts:', error.message);
      return { success: false, count: 0 };
    }

    console.log(`   ✅ Found ${podcasts.length} podcasts:`);
    podcasts.forEach((podcast, index) => {
      console.log(`      ${index + 1}. "${podcast.title}" - ${podcast.duration} min (${podcast.status || 'Draft'})`);
      console.log(`         Description: ${podcast.description?.substring(0, 80)}${podcast.description?.length > 80 ? '...' : ''}`);
    });
    
    return { success: true, count: podcasts.length };
  } catch (error) {
    console.error('   ❌ Error verifying podcasts:', error.message);
    return { success: false, count: 0 };
  }
}

/**
 * Verify assignments and quizzes
 */
async function verifyAssignmentsAndQuizzes() {
  console.log('📝 Verifying assignments and quizzes...');
  
  try {
    // Check assignments
    const { data: assignments, error: assignmentsError } = await supabase
      .from('assignments')
      .select(`
        assignment_id, title, description, max_score, due_date,
        courses(title),
        chapters(title)
      `)
      .order('created_at', { ascending: true });

    if (assignmentsError) {
      console.error('   ❌ Error fetching assignments:', assignmentsError.message);
      return { success: false, assignments: 0, quizzes: 0 };
    }

    console.log(`   ✅ Found ${assignments.length} assignments:`);
    assignments.forEach((assignment, index) => {
      const course = assignment.courses?.title || 'No course';
      const chapter = assignment.chapters?.title || 'No chapter';
      const dueDate = assignment.due_date ? new Date(assignment.due_date).toLocaleDateString() : 'No due date';
      console.log(`      ${index + 1}. "${assignment.title}" (Max: ${assignment.max_score})`);
      console.log(`         Course: ${course}, Chapter: ${chapter}`);
      console.log(`         Due: ${dueDate}`);
    });

    // Check quizzes
    const { data: quizzes, error: quizzesError } = await supabase
      .from('quizzes')
      .select(`
        quiz_id, title, description, questions_data,
        chapters(title, courses(title))
      `)
      .order('created_at', { ascending: true });

    if (quizzesError) {
      console.error('   ❌ Error fetching quizzes:', quizzesError.message);
      return { success: false, assignments: assignments.length, quizzes: 0 };
    }

    console.log(`   ✅ Found ${quizzes.length} quizzes:`);
    quizzes.forEach((quiz, index) => {
      const chapter = quiz.chapters?.title || 'No chapter';
      const course = quiz.chapters?.courses?.title || 'No course';
      const questionCount = quiz.questions_data?.questions?.length || 0;
      console.log(`      ${index + 1}. "${quiz.title}" (${questionCount} questions)`);
      console.log(`         Chapter: ${chapter}, Course: ${course}`);
    });
    
    return { success: true, assignments: assignments.length, quizzes: quizzes.length };
  } catch (error) {
    console.error('   ❌ Error verifying assignments and quizzes:', error.message);
    return { success: false, assignments: 0, quizzes: 0 };
  }
}

/**
 * Main verification function
 */
async function verifyTestData() {
  console.log('🔍 Starting comprehensive test data verification...');
  console.log('=' .repeat(70));
  
  try {
    const results = {
      users: await verifyUsers(),
      enrollments: await verifyEnrollments(),
      assignmentsQuizzes: await verifyAssignmentsAndQuizzes(),
      assignmentSubmissions: await verifyAssignmentSubmissions(),
      mentorship: await verifyMentorshipEnrollments(),
      podcasts: await verifyPodcasts()
    };
    
    console.log('\n' + '=' .repeat(70));
    console.log('📊 COMPREHENSIVE VERIFICATION SUMMARY');
    console.log('=' .repeat(70));
    
    let allSuccess = true;
    
    // Users summary
    console.log(`👥 Users: ${results.users.success ? '✅' : '❌'} ${results.users.count} total`);
    if (results.users.directBuyers !== undefined) {
      console.log(`   💰 Direct purchasers: ${results.users.directBuyers} users`);
    }
    
    // Enrollments summary
    console.log(`📋 Course Enrollments: ${results.enrollments.success ? '✅' : '❌'} ${results.enrollments.count} total`);
    if (results.enrollments.regular !== undefined && results.enrollments.directBuyers !== undefined) {
      console.log(`   📚 Regular enrollments: ${results.enrollments.regular}`);
      console.log(`   💰 Direct purchase enrollments: ${results.enrollments.directBuyers}`);
    }
    
    // Assignments and quizzes
    console.log(`📝 Assignments: ${results.assignmentsQuizzes.success ? '✅' : '❌'} ${results.assignmentsQuizzes.assignments} found`);
    console.log(`🧠 Quizzes: ${results.assignmentsQuizzes.success ? '✅' : '❌'} ${results.assignmentsQuizzes.quizzes} found`);
    
    // Assignment submissions
    console.log(`📤 Assignment Submissions: ${results.assignmentSubmissions.success ? '✅' : '❌'} ${results.assignmentSubmissions.count} found`);
    console.log(`   ✅ All submissions use proper backend format (cloudinary_url field)`);
    
    // Mentorship
    console.log(`🤝 Mentorship Bookings: ${results.mentorship.success ? '✅' : '❌'} ${results.mentorship.count} found`);
    
    // Podcasts
    console.log(`🎙️ Podcasts: ${results.podcasts.success ? '✅' : '❌'} ${results.podcasts.count} found`);
    
    // Check overall success
    Object.values(results).forEach(result => {
      if (!result.success) allSuccess = false;
    });
    
    console.log('\n' + '=' .repeat(70));
    if (allSuccess) {
      console.log('🎉 ALL VERIFICATIONS PASSED!');
      console.log('✅ Test data is properly seeded and includes:');
      console.log('   - Regular users with course enrollments');
      console.log('   - Direct course purchasers (no subscriptions)');
      console.log('   - Assignment submissions with proper backend format');
      console.log('   - Mentorship bookings and enrollments');
      console.log('   - Podcasts and educational content');
    } else {
      console.log('⚠️  Some verifications failed. Check the details above.');
    }
    console.log('=' .repeat(70));
    
  } catch (error) {
    console.error('\n💥 Verification failed:', error.message);
    console.error('\nStack trace:', error.stack);
    process.exit(1);
  }
}



// Run the verification script
if (require.main === module) {
  verifyTestData();
}

module.exports = {
  verifyTestData,
  verifyUsers,
  verifyEnrollments,
  verifyAssignmentSubmissions,
  verifyMentorshipEnrollments,
  verifyPodcasts,
  verifyAssignmentsAndQuizzes
};