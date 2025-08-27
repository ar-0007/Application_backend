// scripts/createAdminCredentials.js
require('dotenv').config();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createClient } = require('@supabase/supabase-js');

// Use the same configuration as the main application
const JWT_SECRET = process.env.JWT_SECRET;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SALT_ROUNDS = 10; // Same as passwordHasher.js

if (!JWT_SECRET) {
  console.error('❌ JWT_SECRET is not defined in .env file');
  process.exit(1);
}

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Supabase configuration is missing in .env file');
  process.exit(1);
}

// Initialize Supabase client with service role key for admin operations
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

/**
 * Creates admin credentials using the same JWT and salt configuration as the backend
 * @param {string} email - Admin email address
 * @param {string} password - Admin password (plain text)
 * @param {string} firstName - Admin first name
 * @param {string} lastName - Admin last name
 */
async function createAdminCredentials(email, password, firstName, lastName) {
  try {
    console.log('🔐 Creating admin credentials...');
    
    // Check if user already exists
    const { data: existingUser, error: checkError } = await supabase
      .from('users')
      .select('user_id, email, role')
      .eq('email', email)
      .single();

    if (existingUser) {
      console.log(`⚠️  User with email ${email} already exists with role: ${existingUser.role}`);
      
      if (existingUser.role === 'ADMIN') {
        console.log('✅ User is already an admin');
        return;
      } else {
        console.log('🔄 Updating existing user to admin role...');
        
        // Hash the new password using the same method as the backend
        const salt = await bcrypt.genSalt(SALT_ROUNDS);
        const hashedPassword = await bcrypt.hash(password, salt);
        
        // Update existing user to admin
        const { data: updatedUser, error: updateError } = await supabase
          .from('users')
          .update({
            password_hash: hashedPassword,
            salt: salt,
            first_name: firstName,
            last_name: lastName,
            role: 'ADMIN',
            is_active: true,
            updated_at: new Date().toISOString()
          })
          .eq('user_id', existingUser.user_id)
          .select()
          .single();

        if (updateError) {
          throw new Error(`Failed to update user to admin: ${updateError.message}`);
        }

        console.log('✅ Successfully updated user to admin role');
        return updatedUser;
      }
    }

    // Create new admin user
    console.log('👤 Creating new admin user...');
    
    // Hash password using the same method as the backend
    const salt = await bcrypt.genSalt(SALT_ROUNDS);
    const hashedPassword = await bcrypt.hash(password, salt);
    
    // Generate a separate salt for the database constraint (same as userService.js)
    const dbSalt = Math.random().toString(36).substring(2, 15);

    // Insert new admin user
    const { data: newUser, error: createError } = await supabase
      .from('users')
      .insert({
        email: email,
        password_hash: hashedPassword,
        salt: dbSalt, // Database salt for constraint
        first_name: firstName,
        last_name: lastName,
        role: 'ADMIN',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single();

    if (createError) {
      throw new Error(`Failed to create admin user: ${createError.message}`);
    }

    console.log('✅ Successfully created admin user');
    return newUser;

  } catch (error) {
    console.error('❌ Error creating admin credentials:', error.message);
    throw error;
  }
}

/**
 * Generates a JWT token for the admin user (for testing purposes)
 * @param {object} user - User object from database
 * @returns {string} JWT token
 */
function generateAdminToken(user) {
  const payload = {
    id: user.user_id,
    email: user.email,
    role: user.role,
    isActive: user.is_active,
  };
  
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '24h' });
}

/**
 * Main function to create admin credentials
 */
async function main() {
  try {
    // Default admin credentials - CHANGE THESE!
    const adminCredentials = {
      email: 'admin@detailersuniversity.com',
      password: 'Admin123!@#', // Strong default password
      firstName: 'System',
      lastName: 'Administrator'
    };

    console.log('🚀 Starting admin credentials creation process...');
    console.log(`📧 Email: ${adminCredentials.email}`);
    console.log(`🔑 Password: ${adminCredentials.password}`);
    console.log('⚠️  IMPORTANT: Change the default password after first login!\n');

    // Create admin user
    const adminUser = await createAdminCredentials(
      adminCredentials.email,
      adminCredentials.password,
      adminCredentials.firstName,
      adminCredentials.lastName
    );

    if (adminUser) {
      // Generate test JWT token
      const token = generateAdminToken(adminUser);
      
      console.log('\n🎉 Admin credentials created successfully!');
      console.log('\n📋 Admin Details:');
      console.log(`   User ID: ${adminUser.user_id}`);
      console.log(`   Email: ${adminUser.email}`);
      console.log(`   Name: ${adminUser.first_name} ${adminUser.last_name}`);
      console.log(`   Role: ${adminUser.role}`);
      console.log(`   Active: ${adminUser.is_active}`);
      
      console.log('\n🔐 Login Credentials:');
      console.log(`   Email: ${adminCredentials.email}`);
      console.log(`   Password: ${adminCredentials.password}`);
      
      console.log('\n🎫 Test JWT Token (24h expiry):');
      console.log(`   ${token}`);
      
      console.log('\n⚠️  Security Reminders:');
      console.log('   1. Change the default password immediately after first login');
      console.log('   2. Use a strong, unique password');
      console.log('   3. Enable two-factor authentication if available');
      console.log('   4. Keep your credentials secure and never share them');
    }

  } catch (error) {
    console.error('\n💥 Failed to create admin credentials:', error.message);
    process.exit(1);
  }
}

// Run the script
if (require.main === module) {
  main()
    .then(() => {
      console.log('\n✅ Script completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Script failed:', error.message);
      process.exit(1);
    });
}

module.exports = {
  createAdminCredentials,
  generateAdminToken
};