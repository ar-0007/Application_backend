const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function getCourseId() {
  try {
    const { data: courses, error } = await supabase
      .from('courses')
      .select('course_id, title')
      .limit(1);

    if (error) {
      console.error('Error fetching courses:', error);
      return;
    }

    if (courses && courses.length > 0) {
      console.log('Found course:');
      console.log('ID:', courses[0].course_id);
      console.log('Title:', courses[0].title);
    } else {
      console.log('No courses found');
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}

getCourseId();