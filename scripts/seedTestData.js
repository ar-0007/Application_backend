// scripts/seedTestData.js
require('dotenv').config();
const bcrypt = require('bcrypt');
const { createClient } = require('@supabase/supabase-js');

// Use the same configuration as the main application
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SALT_ROUNDS = 10;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Supabase configuration is missing in .env file');
  process.exit(1);
}

// Initialize Supabase client
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

/**
 * Generate a random password hash and salt
 */
async function generatePasswordHash(password) {
  const salt = await bcrypt.genSalt(SALT_ROUNDS);
  const hash = await bcrypt.hash(password, salt);
  return { hash, salt };
}

/**
 * Create dummy users with various roles and statuses
 */
async function createDummyUsers() {
  console.log('👥 Creating dummy users...');
  
  const users = [
    {
      email: 'student1@test.com',
      password: 'Student123!',
      first_name: 'John',
      last_name: 'Doe',
      role: 'STUDENT',
      is_active: true
    },
    {
      email: 'student2@test.com',
      password: 'Student123!',
      first_name: 'Jane',
      last_name: 'Smith',
      role: 'STUDENT',
      is_active: true
    },
    {
      email: 'student3@test.com',
      password: 'Student123!',
      first_name: 'Mike',
      last_name: 'Johnson',
      role: 'STUDENT',
      is_active: false // Inactive user for testing
    },
    {
      email: 'student4@test.com',
      password: 'Student123!',
      first_name: 'Sarah',
      last_name: 'Wilson',
      role: 'STUDENT',
      is_active: true
    },
    {
      email: 'student5@test.com',
      password: 'Student123!',
      first_name: 'David',
      last_name: 'Brown',
      role: 'STUDENT',
      is_active: true
    },
    // Direct course purchasers (no subscriptions)
    {
      email: 'directbuyer1@test.com',
      password: 'Direct123!',
      first_name: 'Emma',
      last_name: 'Thompson',
      role: 'STUDENT',
      is_active: true
    },
    {
      email: 'directbuyer2@test.com',
      password: 'Direct123!',
      first_name: 'Robert',
      last_name: 'Martinez',
      role: 'STUDENT',
      is_active: true
    },
    {
      email: 'directbuyer3@test.com',
      password: 'Direct123!',
      first_name: 'Lisa',
      last_name: 'Anderson',
      role: 'STUDENT',
      is_active: true
    }
  ];

  const createdUsers = [];
  
  for (const userData of users) {
    try {
      // Check if user already exists
      const { data: existingUser } = await supabase
        .from('users')
        .select('user_id')
        .eq('email', userData.email)
        .single();

      if (existingUser) {
        console.log(`   ⚠️  User ${userData.email} already exists, skipping...`);
        createdUsers.push(existingUser);
        continue;
      }

      // Generate password hash
      const { hash, salt } = await generatePasswordHash(userData.password);
      
      // Create user
      const { data: newUser, error } = await supabase
        .from('users')
        .insert({
          email: userData.email,
          password_hash: hash,
          salt: salt,
          first_name: userData.first_name,
          last_name: userData.last_name,
          role: userData.role,
          is_active: userData.is_active
        })
        .select()
        .single();

      if (error) {
        console.error(`   ❌ Error creating user ${userData.email}:`, error.message);
        continue;
      }

      console.log(`   ✅ Created user: ${userData.email} (${userData.role})`);
      createdUsers.push(newUser);
    } catch (error) {
      console.error(`   ❌ Error processing user ${userData.email}:`, error.message);
    }
  }

  return createdUsers;
}

/**
 * Create categories for courses
 */
async function createCategories() {
  console.log('📂 Creating course categories...');
  
  const categories = [
    {
      name: 'Car Detailing Basics',
      description: 'Fundamental car detailing techniques and methods',
      slug: 'car-detailing-basics'
    },
    {
      name: 'Advanced Techniques',
      description: 'Advanced car detailing and restoration techniques',
      slug: 'advanced-techniques'
    },
    {
      name: 'Business & Marketing',
      description: 'Building and growing your detailing business',
      slug: 'business-marketing'
    },
    {
      name: 'Tools & Equipment',
      description: 'Professional tools and equipment guide',
      slug: 'tools-equipment'
    }
  ];

  const createdCategories = [];
  
  for (const categoryData of categories) {
    try {
      // Check if category already exists
      const { data: existingCategory } = await supabase
        .from('categories')
        .select('category_id')
        .eq('slug', categoryData.slug)
        .single();

      if (existingCategory) {
        console.log(`   ⚠️  Category ${categoryData.name} already exists, skipping...`);
        createdCategories.push(existingCategory);
        continue;
      }

      // Create category
      const { data: newCategory, error } = await supabase
        .from('categories')
        .insert(categoryData)
        .select()
        .single();

      if (error) {
        console.error(`   ❌ Error creating category ${categoryData.name}:`, error.message);
        continue;
      }

      console.log(`   ✅ Created category: ${categoryData.name}`);
      createdCategories.push(newCategory);
    } catch (error) {
      console.error(`   ❌ Error processing category ${categoryData.name}:`, error.message);
    }
  }

  return createdCategories;
}

/**
 * Create instructors with corresponding user accounts
 */
async function createInstructors() {
  console.log('👨‍🏫 Creating instructors...');
  
  const instructors = [
    {
      first_name: 'Alex',
      last_name: 'Rodriguez',
      email: 'alex.rodriguez@detailersuniversity.com',
      bio: 'Professional car detailer with 15+ years of experience. Specializes in paint correction and ceramic coatings.',
      specialties: ['Paint Correction', 'Ceramic Coatings', 'Interior Detailing'],
      experience_years: 15,
      education: 'Certified Master Detailer, International Detailing Association',
      certifications: ['IDA Master Detailer', 'Ceramic Pro Certified', 'XPEL Certified'],
      hourly_rate: 150.00,
      password: 'Instructor123!@#'
    },
    {
      first_name: 'Maria',
      last_name: 'Garcia',
      email: 'maria.garcia@detailersuniversity.com',
      bio: 'Business coach and successful detailing shop owner. Helps detailers build profitable businesses.',
      specialties: ['Business Development', 'Marketing', 'Customer Service'],
      experience_years: 12,
      education: 'MBA in Business Administration, Certified Business Coach',
      certifications: ['Certified Business Coach', 'Digital Marketing Specialist'],
      hourly_rate: 120.00,
      password: 'Instructor123!@#'
    }
  ];

  const createdInstructors = [];
  
  for (const instructorData of instructors) {
    try {
      // Check if instructor already exists
      const { data: existingInstructor } = await supabase
        .from('instructors')
        .select('instructor_id, user_id')
        .eq('email', instructorData.email)
        .single();

      if (existingInstructor) {
        console.log(`   ⚠️  Instructor ${instructorData.email} already exists, skipping...`);
        createdInstructors.push(existingInstructor);
        continue;
      }

      // First create a user account for the instructor
      const { password, ...instructorInfo } = instructorData;
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      
      const { data: newUser, error: userError } = await supabase
        .from('users')
        .insert({
          first_name: instructorInfo.first_name,
          last_name: instructorInfo.last_name,
          email: instructorInfo.email,
          password_hash: hashedPassword,
          salt: salt,
          role: 'ADMIN', // Instructors are admin users
          is_active: true
        })
        .select()
        .single();

      if (userError) {
        console.error(`   ❌ Error creating user for instructor ${instructorData.email}:`, userError.message);
        continue;
      }

      // Then create instructor record with user_id reference
      const { data: newInstructor, error } = await supabase
        .from('instructors')
        .insert({
          ...instructorInfo,
          user_id: newUser.user_id
        })
        .select()
        .single();

      if (error) {
        console.error(`   ❌ Error creating instructor ${instructorData.email}:`, error.message);
        continue;
      }

      console.log(`   ✅ Created instructor: ${instructorData.first_name} ${instructorData.last_name}`);
      createdInstructors.push({ ...newInstructor, user_id: newUser.user_id });
    } catch (error) {
      console.error(`   ❌ Error processing instructor ${instructorData.email}:`, error.message);
    }
  }

  return createdInstructors;
}

/**
 * Create courses with various structures
 */
async function createCourses(categories, instructors) {
  console.log('📚 Creating courses...');
  
  const courses = [
    // COMPREHENSIVE MULTI-CHAPTER COURSES
    {
      title: 'Complete Car Detailing Masterclass',
      description: 'Learn professional car detailing from basics to advanced techniques. This comprehensive course covers everything you need to know.',
      price: 299.99,
      category_id: categories[0]?.category_id,
      instructor_id: instructors[0]?.instructor_id,
      duration_hours: 25,
      level: 'BEGINNER',
      is_published: true,
      video_series: 'Car Detailing Masterclass',
      video_part: 1,
      hasChapters: true
    },
    {
      title: 'Advanced Paint Correction Techniques',
      description: 'Master the art of paint correction with professional techniques and tools.',
      price: 199.99,
      category_id: categories[1]?.category_id,
      instructor_id: instructors[0]?.instructor_id,
      duration_hours: 15,
      level: 'ADVANCED',
      is_published: true,
      video_series: 'Paint Correction Series',
      video_part: 1,
      hasChapters: true
    },
    {
      title: 'Interior Detailing Mastery',
      description: 'Complete guide to professional interior detailing and restoration.',
      price: 179.99,
      category_id: categories[0]?.category_id,
      instructor_id: instructors[0]?.instructor_id,
      duration_hours: 12,
      level: 'INTERMEDIATE',
      is_published: true,
      video_series: 'Interior Detailing Series',
      video_part: 1,
      hasChapters: true
    },
    {
      title: 'Professional Detailing Business Academy',
      description: 'Complete business course covering startup, operations, marketing, and scaling your detailing business.',
      price: 399.99,
      category_id: categories[2]?.category_id,
      instructor_id: instructors[1]?.instructor_id,
      duration_hours: 30,
      level: 'INTERMEDIATE',
      is_published: true,
      video_series: 'Business Academy',
      video_part: 1,
      hasChapters: true
    },
    {
      title: 'Exterior Detailing Complete Course',
      description: 'Comprehensive exterior detailing course covering washing, decontamination, correction, and protection.',
      price: 259.99,
      category_id: categories[0]?.category_id,
      instructor_id: instructors[0]?.instructor_id,
      duration_hours: 20,
      level: 'INTERMEDIATE',
      is_published: true,
      video_series: 'Exterior Detailing Complete',
      video_part: 1,
      hasChapters: true
    },
    
    // COURSE PARTS/MODULES FROM EXISTING SERIES
    {
      title: 'Car Detailing Masterclass - Part 2: Advanced Techniques',
      description: 'Advanced techniques from the masterclass series, focusing on professional-level skills.',
      price: 149.99,
      category_id: categories[0]?.category_id,
      instructor_id: instructors[0]?.instructor_id,
      duration_hours: 12,
      level: 'INTERMEDIATE',
      is_published: true,
      video_series: 'Car Detailing Masterclass',
      video_part: 2,
      hasChapters: true
    },
    {
      title: 'Paint Correction Series - Part 2: Machine Polishing Mastery',
      description: 'Deep dive into machine polishing techniques and advanced correction methods.',
      price: 129.99,
      category_id: categories[1]?.category_id,
      instructor_id: instructors[0]?.instructor_id,
      duration_hours: 10,
      level: 'ADVANCED',
      is_published: true,
      video_series: 'Paint Correction Series',
      video_part: 2,
      hasChapters: true
    },
    {
      title: 'Business Academy - Part 2: Marketing & Customer Acquisition',
      description: 'Advanced marketing strategies and customer acquisition techniques for detailing businesses.',
      price: 179.99,
      category_id: categories[2]?.category_id,
      instructor_id: instructors[1]?.instructor_id,
      duration_hours: 15,
      level: 'ADVANCED',
      is_published: true,
      video_series: 'Business Academy',
      video_part: 2,
      hasChapters: true
    },
    
    // STANDALONE SINGLE COURSES
    {
      title: 'Quick Start: Basic Car Wash Techniques',
      description: 'Single comprehensive video covering essential car washing techniques for beginners.',
      price: 49.99,
      category_id: categories[0]?.category_id,
      instructor_id: instructors[0]?.instructor_id,
      duration_hours: 3,
      level: 'BEGINNER',
      is_published: true,
      video_series: 'Quick Start Series',
      video_part: 1,
      hasChapters: false
    },
    {
      title: 'Ceramic Coating Application Masterclass',
      description: 'Professional ceramic coating application techniques and best practices in one comprehensive video.',
      price: 199.99,
      category_id: categories[1]?.category_id,
      instructor_id: instructors[0]?.instructor_id,
      duration_hours: 8,
      level: 'ADVANCED',
      is_published: true,
      video_series: 'Ceramic Coating Masterclass',
      video_part: 1,
      hasChapters: false
    },
    {
      title: 'Pricing Your Detailing Services',
      description: 'Single focused video on how to price your detailing services competitively and profitably.',
      price: 79.99,
      category_id: categories[2]?.category_id,
      instructor_id: instructors[1]?.instructor_id,
      duration_hours: 4,
      level: 'BEGINNER',
      is_published: true,
      video_series: 'Business Essentials',
      video_part: 1,
      hasChapters: false
    },
    {
      title: 'Headlight Restoration Techniques',
      description: 'Complete guide to professional headlight restoration in one detailed video.',
      price: 89.99,
      category_id: categories[1]?.category_id,
      instructor_id: instructors[0]?.instructor_id,
      duration_hours: 5,
      level: 'INTERMEDIATE',
      is_published: true,
      video_series: 'Restoration Techniques',
      video_part: 1,
      hasChapters: false
    },
    {
      title: 'Social Media Marketing for Detailers',
      description: 'Single comprehensive video on leveraging social media to grow your detailing business.',
      price: 99.99,
      category_id: categories[2]?.category_id,
      instructor_id: instructors[1]?.instructor_id,
      duration_hours: 6,
      level: 'BEGINNER',
      is_published: true,
      video_series: 'Digital Marketing',
      video_part: 1,
      hasChapters: false
    },
    {
      title: 'Engine Bay Detailing Essentials',
      description: 'Professional engine bay cleaning and detailing techniques in one focused video.',
      price: 69.99,
      category_id: categories[0]?.category_id,
      instructor_id: instructors[0]?.instructor_id,
      duration_hours: 4,
      level: 'INTERMEDIATE',
      is_published: true,
      video_series: 'Specialized Detailing',
      video_part: 1,
      hasChapters: false
    },
    
    // UNPUBLISHED COURSE FOR TESTING
    {
      title: 'Advanced Ceramic Coating Systems',
      description: 'Professional ceramic coating application techniques and best practices.',
      price: 249.99,
      category_id: categories[1]?.category_id,
      instructor_id: instructors[0]?.instructor_id,
      duration_hours: 10,
      level: 'ADVANCED',
      is_published: false, // Unpublished course for testing
      video_series: 'Advanced Ceramic Series',
      video_part: 1,
      hasChapters: false
    }
  ];

  const createdCourses = [];
  
  for (const courseData of courses) {
    try {
      // Check if course already exists
      const { data: existingCourse } = await supabase
        .from('courses')
        .select('course_id')
        .eq('title', courseData.title)
        .single();

      if (existingCourse) {
        console.log(`   ⚠️  Course "${courseData.title}" already exists, skipping...`);
        createdCourses.push({ ...existingCourse, hasChapters: courseData.hasChapters });
        continue;
      }

      // Create course
      const { hasChapters, ...courseInsertData } = courseData;
      const { data: newCourse, error } = await supabase
        .from('courses')
        .insert(courseInsertData)
        .select()
        .single();

      if (error) {
        console.error(`   ❌ Error creating course "${courseData.title}":`, error.message);
        continue;
      }

      console.log(`   ✅ Created course: "${courseData.title}" (${courseData.level})`);
      createdCourses.push({ ...newCourse, hasChapters });
    } catch (error) {
      console.error(`   ❌ Error processing course "${courseData.title}":`, error.message);
    }
  }

  return createdCourses;
}

/**
 * Create chapters for courses that have multiple parts
 */
async function createChapters(courses) {
  console.log('📖 Creating chapters for multi-part courses...');
  
  const chaptersData = {
    // ORIGINAL COMPREHENSIVE COURSES
    'Complete Car Detailing Masterclass': [
      { title: 'Introduction to Car Detailing', description: 'Basic concepts and tools overview', order_index: 1 },
      { title: 'Exterior Washing Techniques', description: 'Proper washing methods and techniques', order_index: 2 },
      { title: 'Paint Decontamination', description: 'Clay bar and decontamination process', order_index: 3 },
      { title: 'Polishing and Waxing', description: 'Paint correction and protection', order_index: 4 },
      { title: 'Interior Cleaning', description: 'Complete interior detailing process', order_index: 5 }
    ],
    'Advanced Paint Correction Techniques': [
      { title: 'Paint Inspection and Assessment', description: 'Identifying paint defects and planning correction', order_index: 1 },
      { title: 'Machine Polishing Fundamentals', description: 'Understanding polishers and techniques', order_index: 2 },
      { title: 'Compound and Polish Selection', description: 'Choosing the right products for each situation', order_index: 3 },
      { title: 'Advanced Correction Techniques', description: 'Dealing with severe defects and scratches', order_index: 4 }
    ],
    'Interior Detailing Mastery': [
      { title: 'Interior Assessment and Planning', description: 'Evaluating interior condition and planning approach', order_index: 1 },
      { title: 'Fabric and Upholstery Cleaning', description: 'Deep cleaning techniques for various materials', order_index: 2 },
      { title: 'Leather Care and Restoration', description: 'Professional leather cleaning and conditioning', order_index: 3 },
      { title: 'Dashboard and Trim Detailing', description: 'Cleaning and protecting interior surfaces', order_index: 4 }
    ],
    
    // NEW COMPREHENSIVE COURSES
    'Professional Detailing Business Academy': [
      { title: 'Business Planning and Setup', description: 'Creating your business plan and legal structure', order_index: 1 },
      { title: 'Equipment and Tool Selection', description: 'Choosing the right equipment for your business', order_index: 2 },
      { title: 'Service Pricing and Packages', description: 'How to price your services competitively', order_index: 3 },
      { title: 'Customer Service Excellence', description: 'Building lasting customer relationships', order_index: 4 },
      { title: 'Operations and Workflow', description: 'Streamlining your daily operations', order_index: 5 },
      { title: 'Financial Management', description: 'Managing cash flow and business finances', order_index: 6 }
    ],
    'Exterior Detailing Complete Course': [
      { title: 'Pre-Wash Assessment', description: 'Evaluating exterior condition and planning approach', order_index: 1 },
      { title: 'Washing and Decontamination', description: 'Proper washing and clay bar techniques', order_index: 2 },
      { title: 'Paint Correction Process', description: 'Polishing and removing paint defects', order_index: 3 },
      { title: 'Protection Application', description: 'Applying wax, sealants, and coatings', order_index: 4 },
      { title: 'Wheels and Tires', description: 'Complete wheel and tire detailing', order_index: 5 }
    ],
    
    // COURSE PARTS/MODULES
    'Car Detailing Masterclass - Part 2: Advanced Techniques': [
      { title: 'Advanced Washing Methods', description: 'Foam cannons, pressure washing, and advanced techniques', order_index: 1 },
      { title: 'Paint Correction Basics', description: 'Introduction to machine polishing', order_index: 2 },
      { title: 'Advanced Interior Techniques', description: 'Steam cleaning and advanced interior methods', order_index: 3 },
      { title: 'Specialty Surface Care', description: 'Chrome, plastic, and rubber care', order_index: 4 }
    ],
    'Paint Correction Series - Part 2: Machine Polishing Mastery': [
      { title: 'Polisher Types and Selection', description: 'Understanding different polisher types', order_index: 1 },
      { title: 'Pad and Product Combinations', description: 'Matching pads with compounds and polishes', order_index: 2 },
      { title: 'Advanced Polishing Techniques', description: 'Professional polishing methods and patterns', order_index: 3 },
      { title: 'Finishing and Protection', description: 'Final polishing steps and protection application', order_index: 4 }
    ],
    'Business Academy - Part 2: Marketing & Customer Acquisition': [
      { title: 'Digital Marketing Strategy', description: 'Creating your online marketing plan', order_index: 1 },
      { title: 'Social Media Marketing', description: 'Leveraging social platforms for growth', order_index: 2 },
      { title: 'Customer Acquisition Systems', description: 'Building systems to attract new customers', order_index: 3 },
      { title: 'Retention and Referral Programs', description: 'Keeping customers and generating referrals', order_index: 4 },
      { title: 'Local Marketing Strategies', description: 'Building your local market presence', order_index: 5 }
    ]
  };

  const createdChapters = [];
  
  for (const course of courses) {
    if (!course.hasChapters || !chaptersData[course.title]) {
      continue;
    }

    console.log(`   📚 Creating chapters for "${course.title}"...`);
    
    for (const chapterData of chaptersData[course.title]) {
      try {
        // Check if chapter already exists
        const { data: existingChapter } = await supabase
          .from('chapters')
          .select('chapter_id')
          .eq('course_id', course.course_id)
          .eq('order_index', chapterData.order_index)
          .single();

        if (existingChapter) {
          console.log(`      ⚠️  Chapter "${chapterData.title}" already exists, skipping...`);
          createdChapters.push(existingChapter);
          continue;
        }

        // Create chapter
        const { data: newChapter, error } = await supabase
          .from('chapters')
          .insert({
            ...chapterData,
            course_id: course.course_id
          })
          .select()
          .single();

        if (error) {
          console.error(`      ❌ Error creating chapter "${chapterData.title}":`, error.message);
          continue;
        }

        console.log(`      ✅ Created chapter: "${chapterData.title}"`);
        createdChapters.push(newChapter);
      } catch (error) {
        console.error(`      ❌ Error processing chapter "${chapterData.title}":`, error.message);
      }
    }
  }

  return createdChapters;
}

/**
 * Create assignments for courses and chapters
 */
async function createAssignments(courses, chapters) {
  console.log('📝 Creating assignments...');
  
  const assignments = [
    {
      title: 'Basic Wash Technique Assessment',
      description: 'Submit a video demonstrating proper two-bucket wash method',
      course_id: courses.find(c => c.title === 'Complete Car Detailing Masterclass')?.course_id,
      chapter_id: null,
      max_score: 100,
      due_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
    },
    {
      title: 'Paint Defect Identification',
      description: 'Upload photos of different paint defects with proper identification',
      course_id: null,
      chapter_id: chapters.find(c => c.title === 'Paint Inspection and Assessment')?.chapter_id,
      max_score: 100,
      due_date: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000) // 5 days from now
    },
    {
      title: 'Interior Cleaning Plan',
      description: 'Create a detailed cleaning plan for a heavily soiled interior',
      course_id: courses.find(c => c.title === 'Interior Detailing Mastery')?.course_id,
      chapter_id: null,
      max_score: 100,
      due_date: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000) // 10 days from now
    }
  ];

  const createdAssignments = [];
  
  for (const assignmentData of assignments) {
    try {
      // Skip if no valid course or chapter ID
      if (!assignmentData.course_id && !assignmentData.chapter_id) {
        console.log(`   ⚠️  Skipping assignment "${assignmentData.title}" - no valid course/chapter`);
        continue;
      }

      // Check if assignment already exists
      const { data: existingAssignment } = await supabase
        .from('assignments')
        .select('assignment_id')
        .eq('title', assignmentData.title)
        .single();

      if (existingAssignment) {
        console.log(`   ⚠️  Assignment "${assignmentData.title}" already exists, skipping...`);
        createdAssignments.push(existingAssignment);
        continue;
      }

      // Create assignment
      const { data: newAssignment, error } = await supabase
        .from('assignments')
        .insert(assignmentData)
        .select()
        .single();

      if (error) {
        console.error(`   ❌ Error creating assignment "${assignmentData.title}":`, error.message);
        continue;
      }

      console.log(`   ✅ Created assignment: "${assignmentData.title}"`);
      createdAssignments.push(newAssignment);
    } catch (error) {
      console.error(`   ❌ Error processing assignment "${assignmentData.title}":`, error.message);
    }
  }

  return createdAssignments;
}

/**
 * Create quizzes for chapters
 */
async function createQuizzes(chapters) {
  console.log('🧠 Creating quizzes...');
  
  const quizzesData = [
    {
      title: 'Car Detailing Basics Quiz',
      description: 'Test your knowledge of basic car detailing concepts',
      chapter_id: chapters.find(c => c.title === 'Introduction to Car Detailing')?.chapter_id,
      questions_data: {
        questions: [
          {
            id: 1,
            question: 'What is the recommended method for washing a car?',
            type: 'multiple_choice',
            options: [
              'Single bucket method',
              'Two bucket method',
              'Pressure washer only',
              'Garden hose only'
            ],
            correct_answer: 1,
            points: 25
          },
          {
            id: 2,
            question: 'Which should you wash first?',
            type: 'multiple_choice',
            options: [
              'Wheels and tires',
              'Body panels',
              'Windows',
              'Interior'
            ],
            correct_answer: 0,
            points: 25
          },
          {
            id: 3,
            question: 'What is the purpose of clay bar treatment?',
            type: 'multiple_choice',
            options: [
              'To add shine',
              'To remove contaminants',
              'To apply wax',
              'To dry the car'
            ],
            correct_answer: 1,
            points: 25
          },
          {
            id: 4,
            question: 'How often should you detail your car?',
            type: 'multiple_choice',
            options: [
              'Daily',
              'Weekly',
              'Monthly',
              'Every 3-6 months'
            ],
            correct_answer: 3,
            points: 25
          }
        ]
      }
    },
    {
      title: 'Paint Correction Knowledge Check',
      description: 'Assess your understanding of paint correction principles',
      chapter_id: chapters.find(c => c.title === 'Machine Polishing Fundamentals')?.chapter_id,
      questions_data: {
        questions: [
          {
            id: 1,
            question: 'What type of pad is best for heavy cutting?',
            type: 'multiple_choice',
            options: [
              'Foam finishing pad',
              'Microfiber cutting pad',
              'Wool pad',
              'Soft foam pad'
            ],
            correct_answer: 2,
            points: 33
          },
          {
            id: 2,
            question: 'What should you do before polishing?',
            type: 'multiple_choice',
            options: [
              'Apply wax',
              'Wash and decontaminate',
              'Apply sealant',
              'Nothing special'
            ],
            correct_answer: 1,
            points: 33
          },
          {
            id: 3,
            question: 'What indicates you need to step down to a finer polish?',
            type: 'multiple_choice',
            options: [
              'Scratches are getting worse',
              'Defects are mostly removed',
              'Paint is getting hot',
              'Pad is wearing out'
            ],
            correct_answer: 1,
            points: 34
          }
        ]
      }
    }
  ];

  const createdQuizzes = [];
  
  for (const quizData of quizzesData) {
    try {
      // Skip if no valid chapter ID
      if (!quizData.chapter_id) {
        console.log(`   ⚠️  Skipping quiz "${quizData.title}" - no valid chapter`);
        continue;
      }

      // Check if quiz already exists
      const { data: existingQuiz } = await supabase
        .from('quizzes')
        .select('quiz_id')
        .eq('title', quizData.title)
        .single();

      if (existingQuiz) {
        console.log(`   ⚠️  Quiz "${quizData.title}" already exists, skipping...`);
        createdQuizzes.push(existingQuiz);
        continue;
      }

      // Create quiz
      const { data: newQuiz, error } = await supabase
        .from('quizzes')
        .insert(quizData)
        .select()
        .single();

      if (error) {
        console.error(`   ❌ Error creating quiz "${quizData.title}":`, error.message);
        continue;
      }

      console.log(`   ✅ Created quiz: "${quizData.title}"`);
      createdQuizzes.push(newQuiz);
    } catch (error) {
      console.error(`   ❌ Error processing quiz "${quizData.title}":`, error.message);
    }
  }

  return createdQuizzes;
}

/**
 * Create course enrollments and purchases with various payment statuses
 */
async function createCoursePurchases(users, courses) {
  console.log('💳 Creating course purchases and enrollments...');
  
  const purchases = [
    // ORIGINAL COMPREHENSIVE COURSES ENROLLMENTS
    {
      user_id: users[0]?.user_id, // John Doe
      course_id: courses.find(c => c.title === 'Complete Car Detailing Masterclass')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[1]?.user_id, // Jane Smith
      course_id: courses.find(c => c.title === 'Complete Car Detailing Masterclass')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[1]?.user_id, // Jane Smith
      course_id: courses.find(c => c.title === 'Advanced Paint Correction Techniques')?.course_id,
      payment_status: 'pending',
      enrollment_status: 'PENDING'
    },
    {
      user_id: users[3]?.user_id, // Sarah Wilson
      course_id: courses.find(c => c.title === 'Interior Detailing Mastery')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[4]?.user_id, // David Brown
      course_id: courses.find(c => c.title === 'Advanced Paint Correction Techniques')?.course_id,
      payment_status: 'pending',
      enrollment_status: 'PENDING'
    },
    {
      user_id: users[0]?.user_id, // John Doe
      course_id: courses.find(c => c.title === 'Interior Detailing Mastery')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    
    // NEW COMPREHENSIVE COURSES ENROLLMENTS
    {
      user_id: users[2]?.user_id, // Mike Johnson
      course_id: courses.find(c => c.title === 'Professional Detailing Business Academy')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[3]?.user_id, // Sarah Wilson
      course_id: courses.find(c => c.title === 'Exterior Detailing Complete Course')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[4]?.user_id, // David Brown
      course_id: courses.find(c => c.title === 'Professional Detailing Business Academy')?.course_id,
      payment_status: 'pending',
      enrollment_status: 'PENDING'
    },
    
    // COURSE PARTS/MODULES ENROLLMENTS
    {
      user_id: users[0]?.user_id, // John Doe (already has Part 1)
      course_id: courses.find(c => c.title === 'Car Detailing Masterclass - Part 2: Advanced Techniques')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[1]?.user_id, // Jane Smith
      course_id: courses.find(c => c.title === 'Paint Correction Series - Part 2: Machine Polishing Mastery')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[2]?.user_id, // Mike Johnson
      course_id: courses.find(c => c.title === 'Business Academy - Part 2: Marketing & Customer Acquisition')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    
    // STANDALONE SINGLE COURSES ENROLLMENTS
    {
      user_id: users[3]?.user_id, // Sarah Wilson
      course_id: courses.find(c => c.title === 'Quick Start: Basic Car Wash Techniques')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[4]?.user_id, // David Brown
      course_id: courses.find(c => c.title === 'Ceramic Coating Application Masterclass')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[2]?.user_id, // Mike Johnson
      course_id: courses.find(c => c.title === 'Pricing Your Detailing Services')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[1]?.user_id, // Jane Smith
      course_id: courses.find(c => c.title === 'Headlight Restoration Techniques')?.course_id,
      payment_status: 'pending',
      enrollment_status: 'PENDING'
    },
    
    // DIRECT COURSE PURCHASERS (NO SUBSCRIPTIONS)
    {
      user_id: users[5]?.user_id, // Emma Thompson (directbuyer1)
      course_id: courses.find(c => c.title === 'Complete Car Detailing Masterclass')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[5]?.user_id, // Emma Thompson (directbuyer1)
      course_id: courses.find(c => c.title === 'Social Media Marketing for Detailers')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[5]?.user_id, // Emma Thompson (directbuyer1)
      course_id: courses.find(c => c.title === 'Engine Bay Detailing Essentials')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[6]?.user_id, // Robert Martinez (directbuyer2)
      course_id: courses.find(c => c.title === 'Advanced Paint Correction Techniques')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[6]?.user_id, // Robert Martinez (directbuyer2)
      course_id: courses.find(c => c.title === 'Exterior Detailing Complete Course')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[6]?.user_id, // Robert Martinez (directbuyer2)
      course_id: courses.find(c => c.title === 'Ceramic Coating Application Masterclass')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[7]?.user_id, // Lisa Anderson (directbuyer3)
      course_id: courses.find(c => c.title === 'Professional Detailing Business Academy')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[7]?.user_id, // Lisa Anderson (directbuyer3)
      course_id: courses.find(c => c.title === 'Business Academy - Part 2: Marketing & Customer Acquisition')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    },
    {
      user_id: users[7]?.user_id, // Lisa Anderson (directbuyer3)
      course_id: courses.find(c => c.title === 'Quick Start: Basic Car Wash Techniques')?.course_id,
      payment_status: 'paid',
      enrollment_status: 'APPROVED'
    }
  ];

  const createdEnrollments = [];
  const createdPayments = [];
  
  for (const purchaseData of purchases) {
    try {
      // Skip if no valid user or course ID
      if (!purchaseData.user_id || !purchaseData.course_id) {
        console.log(`   ⚠️  Skipping purchase - missing user or course ID`);
        continue;
      }

      // Check if enrollment already exists
      const { data: existingEnrollment } = await supabase
        .from('enrollments')
        .select('enrollment_id')
        .eq('user_id', purchaseData.user_id)
        .eq('course_id', purchaseData.course_id)
        .single();

      if (existingEnrollment) {
        console.log(`   ⚠️  Enrollment already exists for this user-course combination, skipping...`);
        continue;
      }

      // Get course details for payment amount
      const { data: course } = await supabase
        .from('courses')
        .select('price, title')
        .eq('course_id', purchaseData.course_id)
        .single();

      // Create enrollment
      const { data: newEnrollment, error: enrollmentError } = await supabase
        .from('enrollments')
        .insert({
          user_id: purchaseData.user_id,
          course_id: purchaseData.course_id,
          status: purchaseData.enrollment_status,
          payment_status: purchaseData.payment_status,
          approved_at: purchaseData.enrollment_status === 'APPROVED' ? new Date().toISOString() : null
        })
        .select()
        .single();

      if (enrollmentError) {
        console.error(`   ❌ Error creating enrollment:`, enrollmentError.message);
        continue;
      }

      // Create payment record
      const { data: newPayment, error: paymentError } = await supabase
        .from('payments')
        .insert({
          user_id: purchaseData.user_id,
          course_id: purchaseData.course_id,
          amount: course?.price || 0,
          currency: 'USD',
          payment_method: 'stripe',
          payment_intent_id: `pi_test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          status: purchaseData.payment_status === 'paid' ? 'completed' : purchaseData.payment_status, // payments table uses lowercase
          completed_at: purchaseData.payment_status === 'paid' ? new Date().toISOString() : null
        })
        .select()
        .single();

      if (paymentError) {
        console.error(`   ❌ Error creating payment:`, paymentError.message);
        continue;
      }

      console.log(`   ✅ Created purchase: "${course?.title}" - Status: ${purchaseData.payment_status}`);
      createdEnrollments.push(newEnrollment);
      createdPayments.push(newPayment);
    } catch (error) {
      console.error(`   ❌ Error processing purchase:`, error.message);
    }
  }

  return { enrollments: createdEnrollments, payments: createdPayments };
}

/**
 * Create some subscription data for testing
 */
async function createSubscriptions(users) {
  console.log('🔄 Creating test subscriptions...');
  
  const subscriptions = [
    {
      user_id: users[0]?.user_id, // John Doe
      subscription_type: '3_MONTH',
      status: 'ACTIVE',
      start_date: new Date().toISOString(),
      end_date: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(), // 90 days from now
      amount_paid: 3000.00,
      payment_intent_id: `pi_sub_test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      auto_renew: true
    },
    {
      user_id: users[1]?.user_id, // Jane Smith
      subscription_type: 'MONTHLY',
      status: 'ACTIVE',
      start_date: new Date().toISOString(),
      end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days from now
      amount_paid: 1200.00,
      payment_intent_id: `pi_sub_test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      auto_renew: false
    },
    {
      user_id: users[3]?.user_id, // Sarah Wilson
      subscription_type: 'MONTHLY',
      status: 'EXPIRED',
      start_date: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(), // 60 days ago
      end_date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days ago
      amount_paid: 1200.00,
      payment_intent_id: `pi_sub_test_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      auto_renew: false
    }
  ];

  const createdSubscriptions = [];
  
  for (const subscriptionData of subscriptions) {
    try {
      // Skip if no valid user ID
      if (!subscriptionData.user_id) {
        console.log(`   ⚠️  Skipping subscription - missing user ID`);
        continue;
      }

      // Create subscription
      const { data: newSubscription, error } = await supabase
        .from('subscriptions')
        .insert(subscriptionData)
        .select()
        .single();

      if (error) {
        console.error(`   ❌ Error creating subscription:`, error.message);
        continue;
      }

      console.log(`   ✅ Created subscription: ${subscriptionData.subscription_type} - Status: ${subscriptionData.status}`);
      createdSubscriptions.push(newSubscription);
    } catch (error) {
      console.error(`   ❌ Error processing subscription:`, error.message);
    }
  }

  return createdSubscriptions;
}

/**
 * Create podcasts by admin
 */
async function createPodcasts() {
  console.log('🎙️ Creating podcasts...');
  
  const podcasts = [
    {
      title: 'The Future of Car Detailing Industry',
      description: 'Discussing emerging trends, new technologies, and what the future holds for professional car detailing.',
      video_url: 'https://example.com/podcasts/future-of-detailing.mp4',
      thumbnail_url: 'https://example.com/thumbnails/future-detailing.jpg',
      duration: 2700, // 45 minutes in seconds
      published_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days ago
      status: 'published',
      views_count: 1250,
      likes_count: 89,
      plays_count: 1180
    },
    {
      title: 'Building a Successful Detailing Business',
      description: 'Tips and strategies for starting and growing your car detailing business from industry experts.',
      video_url: 'https://example.com/podcasts/business-success.mp4',
      thumbnail_url: 'https://example.com/thumbnails/business-success.jpg',
      duration: 2280, // 38 minutes in seconds
      published_at: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(), // 14 days ago
      status: 'published',
      views_count: 980,
      likes_count: 67,
      plays_count: 920
    },
    {
      title: 'Advanced Paint Correction Techniques',
      description: 'Deep dive into professional paint correction methods, tools, and best practices.',
      video_url: 'https://example.com/podcasts/paint-correction.mp4',
      thumbnail_url: 'https://example.com/thumbnails/paint-correction.jpg',
      duration: 3120, // 52 minutes in seconds
      published_at: new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString(), // 21 days ago
      status: 'published',
      views_count: 1450,
      likes_count: 112,
      plays_count: 1380
    },
    {
      title: 'Customer Service Excellence in Detailing',
      description: 'How to provide exceptional customer service and build long-term client relationships.',
      video_url: 'https://example.com/podcasts/customer-service.mp4',
      thumbnail_url: 'https://example.com/thumbnails/customer-service.jpg',
      duration: 1980, // 33 minutes in seconds
      published_at: new Date(Date.now() - 28 * 24 * 60 * 60 * 1000).toISOString(), // 28 days ago
      status: 'published',
      views_count: 750,
      likes_count: 45,
      plays_count: 680
    },
    {
      title: 'Ceramic Coatings: Science and Application',
      description: 'Understanding the science behind ceramic coatings and proper application techniques.',
      video_url: 'https://example.com/podcasts/ceramic-coatings.mp4',
      thumbnail_url: 'https://example.com/thumbnails/ceramic-coatings.jpg',
      duration: 2460, // 41 minutes in seconds
      published_at: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString(), // 35 days ago
      status: 'published',
      views_count: 1100,
      likes_count: 78,
      plays_count: 1050
    }
  ];

  const createdPodcasts = [];
  
  for (const podcastData of podcasts) {
    try {
      // Check if podcast already exists
      const { data: existingPodcast } = await supabase
        .from('podcasts')
        .select('podcast_id')
        .eq('title', podcastData.title)
        .single();

      if (existingPodcast) {
        console.log(`   ⚠️  Podcast "${podcastData.title}" already exists, skipping...`);
        createdPodcasts.push(existingPodcast);
        continue;
      }

      // Create podcast
      const { data: newPodcast, error } = await supabase
        .from('podcasts')
        .insert(podcastData)
        .select()
        .single();

      if (error) {
        console.error(`   ❌ Error creating podcast "${podcastData.title}":`, error.message);
        continue;
      }

      const durationMin = Math.floor(podcastData.duration / 60);
      console.log(`   ✅ Created podcast: "${podcastData.title}" (${durationMin} min)`);
      createdPodcasts.push(newPodcast);
    } catch (error) {
      console.error(`   ❌ Error processing podcast "${podcastData.title}":`, error.message);
    }
  }

  return createdPodcasts;
}

/**
 * Create assignment submissions by students
 */
async function createAssignmentSubmissions(users, assignments) {
  console.log('📤 Creating assignment submissions...');
  
  // Only create submissions if we have both users and assignments
  if (!assignments || assignments.length === 0) {
    console.log('   ⚠️  No assignments found, skipping submissions creation');
    return [];
  }
  
  if (!users || users.length === 0) {
    console.log('   ⚠️  No users found, skipping submissions creation');
    return [];
  }
  
  // Filter to get only student users
  const studentUsers = users.filter(user => user.role === 'STUDENT');
  
  if (studentUsers.length === 0) {
    console.log('   ⚠️  No student users found, skipping submissions creation');
    return [];
  }
  
  const submissions = [];
  
  // Create submissions for available assignments and students
  for (let i = 0; i < Math.min(assignments.length, 4); i++) {
    const assignment = assignments[i];
    const student = studentUsers[i % studentUsers.length];
    
    if (assignment && student) {
      submissions.push({
        assignment_id: assignment.assignment_id,
        user_id: student.user_id,
        submission_text: `Submission for assignment "${assignment.title}" by ${student.first_name} ${student.last_name}. This submission demonstrates understanding of the assignment requirements and includes practical examples.`,
        submission_url: `https://example.com/submissions/${student.first_name.toLowerCase()}-assignment-${i + 1}.pdf`,
        score: i % 3 === 0 ? null : Math.floor(Math.random() * 20) + 80, // Some graded, some not
        feedback: i % 3 === 0 ? null : 'Good work! Shows understanding of the concepts.',
        graded_at: i % 3 === 0 ? null : new Date(Date.now() - (i + 1) * 24 * 60 * 60 * 1000).toISOString()
      });
    }
  }

  const createdSubmissions = [];
  
  for (const submissionData of submissions) {
    try {
      // Skip if no valid assignment or user ID
      if (!submissionData.assignment_id || !submissionData.user_id) {
        console.log(`   ⚠️  Skipping submission - missing assignment or user ID`);
        continue;
      }

      // Check if submission already exists
      const { data: existingSubmission } = await supabase
        .from('submissions')
        .select('submission_id')
        .eq('assignment_id', submissionData.assignment_id)
        .eq('user_id', submissionData.user_id)
        .single();

      if (existingSubmission) {
        console.log(`   ⚠️  Submission already exists for this assignment-user combination, skipping...`);
        createdSubmissions.push(existingSubmission);
        continue;
      }

      // Create submission
      const { data: newSubmission, error } = await supabase
        .from('submissions')
        .insert({
          assignment_id: submissionData.assignment_id,
          user_id: submissionData.user_id,
          submission_text: submissionData.submission_text,
          cloudinary_url: null, // Use text submission, not file
          grade: submissionData.score,
          feedback: submissionData.feedback,
          graded_at: submissionData.graded_at
        })
        .select()
        .single();

      if (error) {
        console.error(`   ❌ Error creating submission:`, error.message);
        continue;
      }

      const status = submissionData.score ? `Graded (${submissionData.score}/100)` : 'Pending Review';
      console.log(`   ✅ Created submission: ${status}`);
      createdSubmissions.push(newSubmission);
    } catch (error) {
      console.error(`   ❌ Error processing submission:`, error.message);
    }
  }

  return createdSubmissions;
}

/**
 * Create mentorship slots and bookings
 */
async function createMentorshipData(users, instructors) {
  console.log('🤝 Creating mentorship slots and bookings...');
  
  // Get instructor user_ids from the instructors we created
  const instructorUsers = instructors.filter(i => i.user_id).map(i => i.user_id);
  
  if (instructorUsers.length === 0) {
    console.log(`   ⚠️  No instructor user IDs found, skipping mentorship data creation`);
    return { slots: [], bookings: [] };
  }
  
  // Create mentorship slots
  const mentorshipSlots = [
    {
      mentor_user_id: instructorUsers[0], // Alex Rodriguez
      start_time: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days from now
      end_time: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000).toISOString(), // 1 hour later
      is_booked: true, // Booked
      price: 150.00
    },
    {
      mentor_user_id: instructorUsers[0], // Alex Rodriguez
      start_time: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days from now
      end_time: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000).toISOString(), // 1 hour later
      is_booked: false, // Available
      price: 150.00
    },
    {
      mentor_user_id: instructorUsers[1], // Maria Garcia
      start_time: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString(), // 4 days from now
      end_time: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000).toISOString(), // 1 hour later
      is_booked: true, // Booked
      price: 120.00
    },
    {
      mentor_user_id: instructorUsers[1], // Maria Garcia
      start_time: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days from now
      end_time: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000 + 90 * 60 * 1000).toISOString(), // 1.5 hours later
      is_booked: false, // Available
      price: 180.00
    }
  ];

  const createdSlots = [];
  
  for (const slotData of mentorshipSlots) {
    try {
      // Skip if no valid mentor user ID
      if (!slotData.mentor_user_id) {
        console.log(`   ⚠️  Skipping mentorship slot - missing mentor user ID`);
        continue;
      }

      // Create mentorship slot
      const { data: newSlot, error } = await supabase
        .from('mentorship_slots')
        .insert(slotData)
        .select()
        .single();

      if (error) {
        console.error(`   ❌ Error creating mentorship slot:`, error.message);
        continue;
      }

      const status = slotData.is_booked ? 'Booked' : 'Available';
      console.log(`   ✅ Created mentorship slot: ${new Date(slotData.start_time).toLocaleDateString()} - ${status}`);
      createdSlots.push(newSlot);
    } catch (error) {
      console.error(`   ❌ Error processing mentorship slot:`, error.message);
    }
  }

  // Create mentorship bookings for booked slots
  const bookedSlots = createdSlots.filter(slot => slot.is_booked);
  const bookings = [
    {
      user_id: users[0]?.user_id, // John Doe
      slot_id: bookedSlots[0]?.slot_id, // First booked slot
      payment_status: 'PAID',
      payment_method: 'stripe',
      transaction_id: `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      zoom_link: 'https://zoom.us/j/123456789'
    },
    {
      user_id: users[1]?.user_id, // Jane Smith
      slot_id: bookedSlots[1]?.slot_id, // Second booked slot
      payment_status: 'PAID',
      payment_method: 'stripe',
      transaction_id: `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      zoom_link: 'https://zoom.us/j/987654321'
    }
  ];

  const createdBookings = [];
  
  for (const bookingData of bookings) {
    try {
      // Skip if no valid user or slot ID
      if (!bookingData.user_id || !bookingData.slot_id) {
        console.log(`   ⚠️  Skipping booking - missing user or slot ID`);
        continue;
      }

      // Create mentorship booking
      const { data: newBooking, error } = await supabase
        .from('mentorship_bookings')
        .insert(bookingData)
        .select()
        .single();

      if (error) {
        console.error(`   ❌ Error creating mentorship booking:`, error.message);
        continue;
      }

      console.log(`   ✅ Created mentorship booking: Payment ${bookingData.payment_status}`);
      createdBookings.push(newBooking);
    } catch (error) {
      console.error(`   ❌ Error processing mentorship booking:`, error.message);
    }
  }

  return { slots: createdSlots, bookings: createdBookings };
}

/**
 * Main function to seed all test data
 */
async function main() {
  try {
    console.log('🚀 Starting test data seeding...');
    console.log('=' .repeat(50));
    
    // Create all the test data
    const users = await createDummyUsers();
    const categories = await createCategories();
    const instructors = await createInstructors();
    const courses = await createCourses(categories, instructors);
    const chapters = await createChapters(courses);
    const assignments = await createAssignments(courses, chapters);
    const quizzes = await createQuizzes(chapters);
    const purchases = await createCoursePurchases(users, courses);
    const subscriptions = await createSubscriptions(users);
    
    // Create additional test data
    const podcasts = await createPodcasts();
    const submissions = await createAssignmentSubmissions(users, assignments);
    const mentorshipData = await createMentorshipData(users, instructors);
    
    console.log('\n' + '=' .repeat(50));
    console.log('🎉 Test data seeding completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`   👥 Users created: ${users.length}`);
    console.log(`   📂 Categories created: ${categories.length}`);
    console.log(`   👨‍🏫 Instructors created: ${instructors.length}`);
    console.log(`   📚 Courses created: ${courses.length}`);
    console.log(`   📖 Chapters created: ${chapters.length}`);
    console.log(`   📝 Assignments created: ${assignments.length}`);
    console.log(`   🧠 Quizzes created: ${quizzes.length}`);
    console.log(`   📋 Enrollments created: ${purchases.enrollments?.length || 0}`);
    console.log(`   💳 Payments created: ${purchases.payments?.length || 0}`);
    console.log(`   🔄 Subscriptions created: ${subscriptions.length}`);
    console.log(`   🎙️ Podcasts created: ${podcasts.length}`);
    console.log(`   📤 Assignment Submissions created: ${submissions.length}`);
    console.log(`   🤝 Mentorship Slots created: ${mentorshipData.slots.length}`);
    console.log(`   📅 Mentorship Bookings created: ${mentorshipData.bookings.length}`);
    
    console.log('\n🔑 Test Credentials:');
    console.log('   Admin: admin@detailersuniversity.com / Admin123!@#');
    console.log('   Students:');
    users.forEach(user => {
      if (user.role === 'STUDENT') {
        console.log(`     ${user.email} / Student123! (${user.is_active ? 'Active' : 'Inactive'})`);
      }
    });
    
    console.log('\n✅ You can now test the application with this data!');
    
  } catch (error) {
    console.error('\n💥 Test data seeding failed:', error.message);
    console.error('\nStack trace:', error.stack);
    process.exit(1);
  }
}

// Run the seeding script
if (require.main === module) {
  main();
}

module.exports = {
  createDummyUsers,
  createCategories,
  createInstructors,
  createCourses,
  createChapters,
  createAssignments,
  createQuizzes,
  createCoursePurchases,
  createSubscriptions
};