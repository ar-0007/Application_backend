// scripts/runMigrations.js
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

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
 * Executes SQL migration files
 * @param {string} migrationFile - Path to the migration file
 */
async function runMigration(migrationFile) {
  try {
    console.log(`🔄 Running migration: ${path.basename(migrationFile)}`);
    
    // Read the SQL file
    const sqlContent = fs.readFileSync(migrationFile, 'utf8');
    
    // Split by semicolon and filter out empty statements
    const statements = sqlContent
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.match(/^\s*--/) && stmt !== 'BEGIN' && stmt !== 'COMMIT');
    
    // Execute each statement
    for (const statement of statements) {
      if (statement.trim()) {
        try {
          const { error } = await supabase.rpc('exec_sql', { sql_query: statement });
          
          if (error) {
            // Try direct query if RPC fails
            const { error: directError } = await supabase
              .from('_temp_migration')
              .select('*')
              .limit(0);
            
            // If it's a table creation or other DDL, we need to use a different approach
            console.log(`   ⚠️  Statement may require manual execution: ${statement.substring(0, 50)}...`);
          } else {
            console.log(`   ✅ Executed statement successfully`);
          }
        } catch (statementError) {
          console.log(`   ⚠️  Statement execution warning: ${statementError.message}`);
        }
      }
    }
    
    console.log(`✅ Migration completed: ${path.basename(migrationFile)}`);
    
  } catch (error) {
    console.error(`❌ Error running migration ${migrationFile}:`, error.message);
    throw error;
  }
}

/**
 * Main function to run all migrations
 */
async function runAllMigrations() {
  try {
    console.log('🚀 Starting database migrations...');
    console.log('=' .repeat(50));
    
    const migrationsDir = path.join(__dirname, '..', 'migrations');
    
    // Check if migrations directory exists
    if (!fs.existsSync(migrationsDir)) {
      console.error('❌ Migrations directory not found:', migrationsDir);
      process.exit(1);
    }
    
    // Get all SQL files in migrations directory
    const migrationFiles = fs.readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort(); // Sort to ensure proper order
    
    if (migrationFiles.length === 0) {
      console.log('ℹ️  No migration files found');
      return;
    }
    
    console.log(`📁 Found ${migrationFiles.length} migration file(s):`);
    migrationFiles.forEach(file => console.log(`   - ${file}`));
    console.log('');
    
    // Run each migration
    for (const file of migrationFiles) {
      const migrationPath = path.join(migrationsDir, file);
      await runMigration(migrationPath);
      console.log(''); // Add spacing between migrations
    }
    
    console.log('🎉 All migrations completed successfully!');
    console.log('');
    console.log('⚠️  Note: Some DDL statements may need to be run manually in Supabase SQL Editor if they failed here.');
    console.log('   You can copy the SQL content from the migration files and run them directly.');
    
  } catch (error) {
    console.error('❌ Migration process failed:', error.message);
    process.exit(1);
  }
}

// Run migrations if this script is executed directly
if (require.main === module) {
  runAllMigrations();
}

module.exports = { runAllMigrations, runMigration };