## Available Scripts

### 1. createAdminCredentials.js

Creates admin user credentials for the Detailers University backend system.

#### Features:
- Creates admin user in Supabase database
- Uses bcrypt for secure password hashing
- Generates JWT tokens for authentication testing
- Validates admin user creation
- Provides security reminders

#### Prerequisites:
- `.env` file configured with Supabase credentials
- `JWT_SECRET` defined in environment variables
- Supabase database with `users` table

#### Usage:
```bash
node scripts/createAdminCredentials.js
```

#### Customization:
You can modify the admin user details in the script:
```javascript
const adminUser = {
  email: 'admin@detailersuniversity.com',
  password: 'Admin123!@#',
  first_name: 'Admin',
  last_name: 'User',
  role: 'ADMIN'
};
```

#### Security Notes:
- Change the default password immediately after first use
- Store credentials securely
- Use strong, unique passwords in production
- Consider implementing 2FA for admin accounts

#### Output Example:
```
🚀 Creating admin credentials...
✅ Admin user created successfully!
📧 Email: admin@detailersuniversity.com
🔑 Password: Admin123!@#
👤 Role: ADMIN
🆔 User ID: 12345678-1234-1234-1234-123456789012

🔐 Test JWT Token Generated:
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

⚠️  SECURITY REMINDERS:
- Change the default password immediately
- Store these credentials securely
- Never commit credentials to version control
```

#### Error Handling:
- Validates environment configuration
- Checks for existing admin users
- Provides detailed error messages
- Graceful failure with exit codes

#### Integration:
This script integrates with the backend's authentication system:
- Uses the same password hashing as `passwordHasher.js`
- Compatible with `authService.js` login methods
- Follows the same user schema as the main application

### 2. testAdminLogin.js

Verifies that the generated admin credentials work with the backend authentication system.

#### Usage:
```bash
node scripts/testAdminLogin.js
```

#### What it tests:
- Admin user login with email and password
- JWT token generation and validation
- User role verification
- Authentication service integration

#### Example Output:
```
🧪 Testing admin login...
✅ Admin login successful!
👤 User: admin@detailersuniversity.com
🆔 User ID: 12345678-1234-1234-1234-123456789012
👑 Role: ADMIN

🔐 JWT Token validation:
✅ Token is valid
✅ User role confirmed: ADMIN
✅ Token expiration: Valid

🎉 All authentication tests passed!
```

### 3. seedTestData.js

Populates the database with comprehensive test data for development and testing purposes.

#### Features:
- Creates dummy users with various roles and statuses
- Generates course categories and instructors
- Creates courses with different structures (single video vs multi-chapter)
- Adds chapters, assignments, and quizzes
- Creates course purchases with mixed payment statuses
- Generates subscription data for testing
- Handles existing data gracefully (skips duplicates)

#### Prerequisites:
- `.env` file configured with Supabase credentials
- Database schema properly migrated
- Admin credentials already created

#### Usage:
```bash
node scripts/seedTestData.js
```

#### What it creates:
- **5 test students** with different activity statuses
- **4 course categories** (Car Detailing Basics, Advanced Techniques, etc.)
- **2 instructors** with different specialties
- **5 courses** with varying complexity and publication status
- **13 chapters** across multi-part courses
- **3 assignments** for different courses/chapters
- **2 quizzes** with multiple-choice questions
- **6 course enrollments** with mixed payment statuses
- **3 subscriptions** (active, expired) for testing

#### Test Credentials:
- **Admin**: `admin@detailersuniversity.com` / `Admin123!@#`
- **Students**: `student1@test.com` through `student5@test.com` / `Student123!`

#### Example Output:
```
🚀 Starting test data seeding...
👥 Creating dummy users...
   ✅ Created user: student1@test.com (STUDENT)
📂 Creating course categories...
   ✅ Created category: Car Detailing Basics
👨‍🏫 Creating instructors...
   ✅ Created instructor: Alex Rodriguez
📚 Creating courses...
   ✅ Created course: "Complete Car Detailing Masterclass" (BEGINNER)
📖 Creating chapters for multi-part courses...
   ✅ Created chapter: "Introduction to Car Detailing"
🎉 Test data seeding completed successfully!
```

### 4. verifyTestData.js

Verifies and displays all test data currently in the database.

#### Features:
- Comprehensive database verification
- Detailed data display with relationships
- Testing summary and statistics
- Login credentials reference
- Error handling and reporting

#### Usage:
```bash
node scripts/verifyTestData.js
```

#### What it shows:
- All users with their roles and status
- Course categories and descriptions
- Instructors with specialties and experience
- Courses with pricing, levels, and publication status
- Chapters organized by course
- Assignments with due dates and scoring
- Quizzes with question counts
- Enrollments with payment statuses
- Payment records with transaction details
- Subscriptions with types and renewal status

#### Example Output:
```
🔍 Verifying test data in database...
👥 USERS (6 total):
   admin@detailersuniversity.com - Admin User (ADMIN) ✅ Active
   student1@test.com - John Doe (STUDENT) ✅ Active
📚 COURSES (5 total):
   "Complete Car Detailing Masterclass" - $299.99 (BEGINNER) ✅ Published
🎯 TESTING SUMMARY:
   • 6 test users available for login testing
   • 5 courses with various structures
   • 13 chapters across multi-part courses
```