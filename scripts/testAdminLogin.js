// scripts/testAdminLogin.js
require('dotenv').config();
const authService = require('../src/services/authService');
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
 * Tests admin login credentials
 * @param {string} email - Admin email
 * @param {string} password - Admin password
 */
async function testAdminLogin(email, password) {
  try {
    console.log('🔐 Testing admin login credentials...');
    console.log(`📧 Email: ${email}`);
    
    // Use the same login method as the backend
    const result = await authService.loginUser(supabase, email, password);
    
    console.log('\n✅ Login successful!');
    console.log('\n👤 User Details:');
    console.log(`   ID: ${result.user.id}`);
    console.log(`   Email: ${result.user.email}`);
    console.log(`   Name: ${result.user.firstName} ${result.user.lastName}`);
    console.log(`   Role: ${result.user.role}`);
    console.log(`   Active: ${result.user.isActive}`);
    
    console.log('\n🎫 JWT Token:');
    console.log(`   ${result.token}`);
    
    // Verify the token
    const decoded = authService.verifyToken(result.token);
    console.log('\n🔍 Token Verification:');
    console.log(`   Valid: ✅`);
    console.log(`   User ID: ${decoded.id}`);
    console.log(`   Role: ${decoded.role}`);
    console.log(`   Expires: ${new Date(decoded.exp * 1000).toLocaleString()}`);
    
    return result;
    
  } catch (error) {
    console.error('\n❌ Login failed:', error.message);
    throw error;
  }
}

/**
 * Main function to test admin login
 */
async function main() {
  try {
    // Test with the default admin credentials
    const adminCredentials = {
      email: 'admin@detailersuniversity.com',
      password: 'Admin123!@#'
    };

    console.log('🚀 Starting admin login test...');
    
    await testAdminLogin(adminCredentials.email, adminCredentials.password);
    
    console.log('\n🎉 Admin authentication test completed successfully!');
    console.log('\n✅ The admin credentials are working correctly with the backend auth system.');
    
  } catch (error) {
    console.error('\n💥 Admin authentication test failed:', error.message);
    
    if (error.message.includes('Invalid credentials')) {
      console.log('\n💡 Possible solutions:');
      console.log('   1. Run the createAdminCredentials.js script first');
      console.log('   2. Check if the email/password are correct');
      console.log('   3. Verify the user exists in the database');
    } else if (error.message.includes('fetch failed')) {
      console.log('\n💡 Database connection issue:');
      console.log('   1. Check your Supabase configuration in .env');
      console.log('   2. Verify your internet connection');
      console.log('   3. Ensure the users table exists');
    }
    
    process.exit(1);
  }
}

// Run the test
if (require.main === module) {
  main()
    .then(() => {
      console.log('\n✅ Test completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Test failed:', error.message);
      process.exit(1);
    });
}

module.exports = {
  testAdminLogin
};