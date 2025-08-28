-- =====================================================
-- CONSOLIDATED DATABASE SCHEMA
-- University Learning Platform - Complete Schema
-- =====================================================
-- This file consolidates all migration files into a single comprehensive schema
-- Includes: Core tables, Subscription system, Guest subscriptions, Course documents, and all features

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- UTILITY FUNCTIONS
-- =====================================================

-- Function to update updated_at column automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- CORE TABLES
-- =====================================================

-- Users table
CREATE TABLE IF NOT EXISTS users (
    user_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    salt VARCHAR(255),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'STUDENT' CHECK (role IN ('STUDENT', 'ADMIN', 'GUEST')),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CHECK (
        (role = 'GUEST' AND password_hash IS NULL AND salt IS NULL) OR
        (role IN ('STUDENT', 'ADMIN') AND password_hash IS NOT NULL AND salt IS NOT NULL)
    )
);

-- Categories table
CREATE TABLE IF NOT EXISTS categories (
    category_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    slug VARCHAR(100) NOT NULL UNIQUE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Instructors table
CREATE TABLE IF NOT EXISTS instructors (
    instructor_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    bio TEXT,
    profile_image_url TEXT, -- Cloudinary URL
    specialties TEXT[], -- Array of skills/specialties
    experience_years INTEGER DEFAULT 0,
    education TEXT,
    certifications TEXT[],
    hourly_rate DECIMAL(10, 2) DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Courses table (with course_documents field)
CREATE TABLE IF NOT EXISTS courses (
    course_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    thumbnail_url TEXT, -- Cloudinary URL
    intro_video_url TEXT, -- Cloudinary URL for intro video
    price DECIMAL(10, 2) DEFAULT 0 CHECK (price >= 0),
    category_id UUID REFERENCES categories(category_id),
    instructor_id UUID REFERENCES instructors(instructor_id) ON DELETE SET NULL,
    duration_hours INTEGER DEFAULT 0,
    level VARCHAR(20) DEFAULT 'BEGINNER' CHECK (level IN ('BEGINNER', 'INTERMEDIATE', 'ADVANCED')),
    is_published BOOLEAN DEFAULT false,
    video_series VARCHAR(255), -- Name of the video series
    video_part INTEGER DEFAULT 1, -- Part number in the series
    course_documents JSONB DEFAULT '[]'::jsonb, -- Array of document objects
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add comment for course_documents structure
COMMENT ON COLUMN courses.course_documents IS 'Array of document objects with structure: [{"url": "cloudinary_url", "filename": "original_filename", "description": "optional_description", "uploaded_at": "timestamp"}]';

-- =====================================================
-- COURSE CONTENT TABLES
-- =====================================================

-- Chapters table
CREATE TABLE IF NOT EXISTS chapters (
    chapter_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    order_index INTEGER NOT NULL,
    is_unlocked_by_default BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(course_id, order_index)
);

-- Chapter Media table
CREATE TABLE IF NOT EXISTS chapter_media (
    media_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chapter_id UUID NOT NULL REFERENCES chapters(chapter_id) ON DELETE CASCADE,
    media_type VARCHAR(20) NOT NULL CHECK (media_type IN ('VIDEO', 'DOCUMENT')),
    cloudinary_url TEXT NOT NULL,
    file_name VARCHAR(255),
    description TEXT,
    order_index INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(chapter_id, order_index)
);

-- =====================================================
-- ENROLLMENT AND PROGRESS TABLES
-- =====================================================

-- Enrollments table
CREATE TABLE IF NOT EXISTS enrollments (
    enrollment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    payment_status VARCHAR(20) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'refunded')),
    requested_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    approved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, course_id)
);

-- Chapter Progress table
CREATE TABLE IF NOT EXISTS chapter_progress (
    progress_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    chapter_id UUID NOT NULL REFERENCES chapters(chapter_id) ON DELETE CASCADE,
    is_completed BOOLEAN DEFAULT false,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, chapter_id)
);

-- Video Progress table
CREATE TABLE IF NOT EXISTS video_progress (
    video_progress_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
    chapter_id UUID REFERENCES chapters(chapter_id) ON DELETE CASCADE,
    video_url TEXT NOT NULL,
    current_position DECIMAL(10, 2) DEFAULT 0 CHECK (current_position >= 0),
    total_duration DECIMAL(10, 2) DEFAULT 0 CHECK (total_duration >= 0),
    watch_percentage DECIMAL(5, 2) DEFAULT 0 CHECK (watch_percentage >= 0 AND watch_percentage <= 100),
    is_completed BOOLEAN DEFAULT false,
    last_watched_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, course_id, video_url)
);

-- User Chapter Access table
CREATE TABLE IF NOT EXISTS user_chapter_access (
    access_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    chapter_id UUID NOT NULL REFERENCES chapters(chapter_id) ON DELETE CASCADE,
    is_unlocked BOOLEAN DEFAULT true,
    unlocked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, chapter_id)
);

-- =====================================================
-- ASSESSMENT TABLES
-- =====================================================

-- Assignments table
CREATE TABLE IF NOT EXISTS assignments (
    assignment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID REFERENCES courses(course_id) ON DELETE CASCADE,
    chapter_id UUID REFERENCES chapters(chapter_id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    deadline TIMESTAMP WITH TIME ZONE,
    assignment_file_url TEXT,
    max_score DECIMAL(5, 2) DEFAULT 100 CHECK (max_score >= 0),
    due_date TIMESTAMP WITH TIME ZONE,
    is_published BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CHECK ((course_id IS NOT NULL AND chapter_id IS NULL) OR (course_id IS NULL AND chapter_id IS NOT NULL))
);

-- Submissions table
CREATE TABLE IF NOT EXISTS submissions (
    submission_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID NOT NULL REFERENCES assignments(assignment_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    cloudinary_url TEXT,
    submission_text TEXT,
    feedback TEXT,
    grade DECIMAL(5, 2) CHECK (grade >= 0 AND grade <= 100),
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    graded_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(assignment_id, user_id),
    CHECK (
        (cloudinary_url IS NOT NULL AND submission_text IS NULL) OR 
        (cloudinary_url IS NULL AND submission_text IS NOT NULL)
    )
);

-- Quizzes table (supports both chapter-level and course-level quizzes)
CREATE TABLE IF NOT EXISTS quizzes (
    quiz_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chapter_id UUID REFERENCES chapters(chapter_id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(course_id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    questions_data JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CHECK ((chapter_id IS NOT NULL AND course_id IS NULL) OR (chapter_id IS NULL AND course_id IS NOT NULL))
);

-- Quiz Attempts table
CREATE TABLE IF NOT EXISTS quiz_attempts (
    attempt_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id UUID NOT NULL REFERENCES quizzes(quiz_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    answers_data JSONB NOT NULL,
    score DECIMAL(5, 2) NOT NULL CHECK (score >= 0 AND score <= 100),
    completed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- MENTORSHIP SYSTEM
-- =====================================================

-- Mentorship Slots table
CREATE TABLE IF NOT EXISTS mentorship_slots (
    slot_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    mentor_user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    is_booked BOOLEAN DEFAULT false,
    booked_by_user_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
    price DECIMAL(10, 2) DEFAULT 0 CHECK (price >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CHECK (end_time > start_time)
);

-- Mentorship Bookings table (with rejection_reason)
CREATE TABLE IF NOT EXISTS mentorship_bookings (
    booking_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slot_id UUID NOT NULL REFERENCES mentorship_slots(slot_id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED')),
    payment_method VARCHAR(50),
    transaction_id VARCHAR(255),
    zoom_link TEXT,
    rejection_reason TEXT,
    booked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(slot_id, user_id)
);

-- =====================================================
-- SUBSCRIPTION SYSTEM
-- =====================================================

-- Subscription Plans table
CREATE TABLE IF NOT EXISTS subscription_plans (
    plan_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_name VARCHAR(50) NOT NULL UNIQUE,
    plan_type VARCHAR(20) NOT NULL CHECK (plan_type IN ('MONTHLY', '3_MONTH')),
    duration_months INTEGER NOT NULL CHECK (duration_months > 0),
    price DECIMAL(10, 2) NOT NULL CHECK (price > 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    discount_percentage DECIMAL(5, 2) DEFAULT 0 CHECK (discount_percentage >= 0 AND discount_percentage <= 100),
    is_active BOOLEAN DEFAULT true,
    description TEXT,
    features JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- User Subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
    subscription_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    subscription_type VARCHAR(20) NOT NULL CHECK (subscription_type IN ('MONTHLY', '3_MONTH')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXPIRED', 'CANCELLED', 'PENDING')),
    start_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    end_date TIMESTAMP WITH TIME ZONE NOT NULL,
    amount_paid DECIMAL(10, 2) NOT NULL CHECK (amount_paid > 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    payment_intent_id VARCHAR(255) UNIQUE,
    auto_renew BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, subscription_id)
);

-- Guest Subscriptions table
CREATE TABLE IF NOT EXISTS guest_subscriptions (
    subscription_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_name VARCHAR(255) NOT NULL,
    customer_email VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(20),
    subscription_type VARCHAR(20) NOT NULL CHECK (subscription_type IN ('MONTHLY', '3_MONTH')),
    price DECIMAL(10, 2) NOT NULL CHECK (price > 0),
    duration_months INTEGER NOT NULL CHECK (duration_months > 0),
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACTIVE', 'EXPIRED', 'CANCELLED')),
    payment_method VARCHAR(50),
    transaction_id VARCHAR(255),
    start_date TIMESTAMP WITH TIME ZONE,
    end_date TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- User Badges table
CREATE TABLE IF NOT EXISTS user_badges (
    badge_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    badge_type VARCHAR(30) NOT NULL CHECK (badge_type IN ('3_MONTH_SUBSCRIBER', 'MONTHLY_SUBSCRIBER', 'PREMIUM_MEMBER', 'EARLY_ADOPTER')),
    badge_name VARCHAR(100) NOT NULL,
    badge_description TEXT,
    badge_color VARCHAR(7) DEFAULT '#FFD700',
    badge_icon VARCHAR(50) DEFAULT 'crown',
    is_active BOOLEAN DEFAULT true,
    earned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, badge_type)
);

-- =====================================================
-- PAYMENT SYSTEM
-- =====================================================

-- Payments table (consolidated with all payment types)
CREATE TABLE IF NOT EXISTS payments (
    payment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(course_id) ON DELETE SET NULL,
    mentorship_slot_id UUID REFERENCES mentorship_slots(slot_id) ON DELETE SET NULL,
    subscription_id UUID REFERENCES subscriptions(subscription_id) ON DELETE SET NULL,
    guest_subscription_id UUID REFERENCES guest_subscriptions(subscription_id) ON DELETE SET NULL,
    amount DECIMAL(10, 2) NOT NULL CHECK (amount > 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    payment_method VARCHAR(20) NOT NULL DEFAULT 'stripe',
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
    transaction_id VARCHAR(255),
    payment_intent_id VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CHECK (
        (course_id IS NOT NULL AND mentorship_slot_id IS NULL AND subscription_id IS NULL AND guest_subscription_id IS NULL) OR 
        (course_id IS NULL AND mentorship_slot_id IS NOT NULL AND subscription_id IS NULL AND guest_subscription_id IS NULL) OR
        (course_id IS NULL AND mentorship_slot_id IS NULL AND subscription_id IS NOT NULL AND guest_subscription_id IS NULL) OR
        (course_id IS NULL AND mentorship_slot_id IS NULL AND subscription_id IS NULL AND guest_subscription_id IS NOT NULL)
    )
);

-- =====================================================
-- GUEST SYSTEM
-- =====================================================

-- Guest Course Purchases table
CREATE TABLE IF NOT EXISTS guest_course_purchases (
    purchase_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_name VARCHAR(255) NOT NULL,
    customer_email VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(20),
    course_id UUID NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
    course_price DECIMAL(10, 2) NOT NULL CHECK (course_price > 0),
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
    payment_method VARCHAR(50),
    transaction_id VARCHAR(255),
    access_expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Guest Bookings table
CREATE TABLE IF NOT EXISTS guest_bookings (
    booking_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_name VARCHAR(255) NOT NULL,
    customer_email VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(20),
    preferred_date TIMESTAMP WITH TIME ZONE NOT NULL,
    preferred_time VARCHAR(50),
    preferred_topics TEXT[],
    session_price DECIMAL(10, 2) NOT NULL,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED')),
    payment_method VARCHAR(50),
    transaction_id VARCHAR(255),
    meeting_link TEXT,
    booking_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (booking_status IN ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- CONTENT MANAGEMENT
-- =====================================================

-- Podcasts table
CREATE TABLE IF NOT EXISTS podcasts (
    podcast_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    audio_url TEXT NOT NULL,
    thumbnail_url TEXT,
    duration_seconds INTEGER DEFAULT 0,
    is_published BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published', 'archived')),
    views_count INTEGER DEFAULT 0
);

-- Marketing Contacts table
CREATE TABLE IF NOT EXISTS marketing_contacts (
    contact_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    message TEXT,
    source VARCHAR(50) DEFAULT 'website',
    status VARCHAR(20) DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'converted', 'closed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- INDEXES
-- =====================================================

-- Core table indexes
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_courses_published ON courses(is_published);
CREATE INDEX IF NOT EXISTS idx_courses_documents ON courses USING GIN (course_documents);
CREATE INDEX IF NOT EXISTS idx_chapters_course_id ON chapters(course_id);
CREATE INDEX IF NOT EXISTS idx_chapters_order ON chapters(course_id, order_index);
CREATE INDEX IF NOT EXISTS idx_chapter_media_chapter_id ON chapter_media(chapter_id);

-- Enrollment and progress indexes
CREATE INDEX IF NOT EXISTS idx_enrollments_user_id ON enrollments(user_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course_id ON enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_status ON enrollments(status);
CREATE INDEX IF NOT EXISTS idx_chapter_progress_user_id ON chapter_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_video_progress_user_id ON video_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_user_chapter_access_user_id ON user_chapter_access(user_id);

-- Assessment indexes
CREATE INDEX IF NOT EXISTS idx_assignments_course_id ON assignments(course_id);
CREATE INDEX IF NOT EXISTS idx_assignments_chapter_id ON assignments(chapter_id);
CREATE INDEX IF NOT EXISTS idx_submissions_assignment_id ON submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_user_id ON submissions(user_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_chapter_id ON quizzes(chapter_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_id ON quiz_attempts(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_id ON quiz_attempts(user_id);

-- Mentorship indexes
CREATE INDEX IF NOT EXISTS idx_mentorship_slots_mentor_id ON mentorship_slots(mentor_user_id);
CREATE INDEX IF NOT EXISTS idx_mentorship_bookings_user_id ON mentorship_bookings(user_id);

-- Subscription system indexes
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_end_date ON subscriptions(end_date);
CREATE INDEX IF NOT EXISTS idx_subscriptions_type ON subscriptions(subscription_type);
CREATE INDEX IF NOT EXISTS idx_user_badges_user_id ON user_badges(user_id);
CREATE INDEX IF NOT EXISTS idx_user_badges_type ON user_badges(badge_type);
CREATE INDEX IF NOT EXISTS idx_user_badges_active ON user_badges(is_active);
CREATE INDEX IF NOT EXISTS idx_subscription_plans_type ON subscription_plans(plan_type);
CREATE INDEX IF NOT EXISTS idx_subscription_plans_active ON subscription_plans(is_active);

-- Guest system indexes
CREATE INDEX IF NOT EXISTS idx_guest_subscriptions_email ON guest_subscriptions(customer_email);
CREATE INDEX IF NOT EXISTS idx_guest_subscriptions_status ON guest_subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_guest_subscriptions_payment_status ON guest_subscriptions(payment_status);
CREATE INDEX IF NOT EXISTS idx_guest_subscriptions_end_date ON guest_subscriptions(end_date);
CREATE INDEX IF NOT EXISTS idx_guest_subscriptions_type ON guest_subscriptions(subscription_type);
CREATE INDEX IF NOT EXISTS idx_guest_subscriptions_created_at ON guest_subscriptions(created_at);
CREATE INDEX IF NOT EXISTS idx_guest_course_purchases_email ON guest_course_purchases(customer_email);
CREATE INDEX IF NOT EXISTS idx_guest_course_purchases_course_id ON guest_course_purchases(course_id);

-- Payment indexes
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_course_id ON payments(course_id);
CREATE INDEX IF NOT EXISTS idx_payments_subscription_id ON payments(subscription_id);
CREATE INDEX IF NOT EXISTS idx_payments_guest_subscription_id ON payments(guest_subscription_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

-- Unique constraint for active guest subscriptions
CREATE UNIQUE INDEX IF NOT EXISTS idx_guest_subscriptions_unique_active 
    ON guest_subscriptions(customer_email) 
    WHERE status = 'ACTIVE';

-- =====================================================
-- TRIGGERS
-- =====================================================

-- Update triggers for all tables
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_instructors_updated_at BEFORE UPDATE ON instructors FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_courses_updated_at BEFORE UPDATE ON courses FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_chapters_updated_at BEFORE UPDATE ON chapters FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_chapter_media_updated_at BEFORE UPDATE ON chapter_media FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_enrollments_updated_at BEFORE UPDATE ON enrollments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_chapter_progress_updated_at BEFORE UPDATE ON chapter_progress FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_video_progress_updated_at BEFORE UPDATE ON video_progress FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_user_chapter_access_updated_at BEFORE UPDATE ON user_chapter_access FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_assignments_updated_at BEFORE UPDATE ON assignments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_submissions_updated_at BEFORE UPDATE ON submissions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_quizzes_updated_at BEFORE UPDATE ON quizzes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_quiz_attempts_updated_at BEFORE UPDATE ON quiz_attempts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_mentorship_slots_updated_at BEFORE UPDATE ON mentorship_slots FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_mentorship_bookings_updated_at BEFORE UPDATE ON mentorship_bookings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_guest_subscriptions_updated_at BEFORE UPDATE ON guest_subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_user_badges_updated_at BEFORE UPDATE ON user_badges FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_subscription_plans_updated_at BEFORE UPDATE ON subscription_plans FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_guest_course_purchases_updated_at BEFORE UPDATE ON guest_course_purchases FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_guest_bookings_updated_at BEFORE UPDATE ON guest_bookings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_podcasts_updated_at BEFORE UPDATE ON podcasts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_marketing_contacts_updated_at BEFORE UPDATE ON marketing_contacts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- SUBSCRIPTION SYSTEM FUNCTIONS
-- =====================================================

-- Function to automatically assign badges when subscription is created/updated
CREATE OR REPLACE FUNCTION assign_subscription_badge()
RETURNS TRIGGER AS $$
BEGIN
    -- Only process for ACTIVE subscriptions
    IF NEW.status = 'ACTIVE' THEN
        -- Remove any existing subscription badges for this user
        UPDATE user_badges 
        SET is_active = false, expires_at = NOW()
        WHERE user_id = NEW.user_id 
        AND badge_type IN ('3_MONTH_SUBSCRIBER', 'MONTHLY_SUBSCRIBER');
        
        -- Assign appropriate badge based on subscription type
        IF NEW.subscription_type = '3_MONTH' THEN
            INSERT INTO user_badges (user_id, badge_type, badge_name, badge_description, badge_color, badge_icon, expires_at)
            VALUES (
                NEW.user_id,
                '3_MONTH_SUBSCRIBER',
                '3-Month Subscriber',
                'Premium 3-month subscriber with all courses unlocked',
                '#FFD700', -- Gold color
                'crown',
                NEW.end_date
            )
            ON CONFLICT (user_id, badge_type) DO UPDATE SET
                is_active = true,
                expires_at = NEW.end_date,
                updated_at = NOW();
        ELSIF NEW.subscription_type = 'MONTHLY' THEN
            INSERT INTO user_badges (user_id, badge_type, badge_name, badge_description, badge_color, badge_icon, expires_at)
            VALUES (
                NEW.user_id,
                'MONTHLY_SUBSCRIBER',
                'Monthly Subscriber',
                'Active monthly subscriber',
                '#C0C0C0', -- Silver color
                'star',
                NEW.end_date
            )
            ON CONFLICT (user_id, badge_type) DO UPDATE SET
                is_active = true,
                expires_at = NEW.end_date,
                updated_at = NOW();
        END IF;
    ELSIF NEW.status IN ('EXPIRED', 'CANCELLED') THEN
        -- Deactivate badges when subscription expires or is cancelled
        UPDATE user_badges 
        SET is_active = false, expires_at = NOW()
        WHERE user_id = NEW.user_id 
        AND badge_type IN ('3_MONTH_SUBSCRIBER', 'MONTHLY_SUBSCRIBER')
        AND is_active = true;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for automatic badge assignment
CREATE TRIGGER subscription_badge_trigger
    AFTER INSERT OR UPDATE ON subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION assign_subscription_badge();

-- Function to check and update expired subscriptions
CREATE OR REPLACE FUNCTION update_expired_subscriptions()
RETURNS INTEGER AS $$
DECLARE
    updated_count INTEGER;
BEGIN
    -- Update expired subscriptions
    UPDATE subscriptions 
    SET status = 'EXPIRED', updated_at = NOW()
    WHERE status = 'ACTIVE' 
    AND end_date < NOW();
    
    GET DIAGNOSTICS updated_count = ROW_COUNT;
    
    -- Deactivate badges for expired subscriptions
    UPDATE user_badges 
    SET is_active = false, expires_at = NOW()
    WHERE expires_at < NOW() 
    AND is_active = true
    AND badge_type IN ('3_MONTH_SUBSCRIBER', 'MONTHLY_SUBSCRIBER');
    
    RETURN updated_count;
END;
$$ LANGUAGE plpgsql;

-- Function to clean up expired guest subscriptions
CREATE OR REPLACE FUNCTION cleanup_expired_guest_subscriptions()
RETURNS INTEGER AS $$
DECLARE
    updated_count INTEGER;
BEGIN
    -- Update expired guest subscriptions
    UPDATE guest_subscriptions 
    SET status = 'EXPIRED', updated_at = NOW()
    WHERE status = 'ACTIVE' 
    AND end_date < NOW();
    
    GET DIAGNOSTICS updated_count = ROW_COUNT;
    
    RETURN updated_count;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- INITIAL DATA
-- =====================================================

-- Insert default subscription plans
INSERT INTO subscription_plans (plan_name, plan_type, duration_months, price, discount_percentage, description, features) VALUES
('Monthly Plan', 'MONTHLY', 1, 1000.00, 0, 'Standard monthly subscription', '["Access to all courses", "Monthly mentorship sessions", "Standard support"]'),
('3-Month Plan', '3_MONTH', 3, 2000.00, 0, '3-month subscription - All courses unlocked', '["Access to all courses", "Priority mentorship sessions", "Premium support", "3-month subscriber badge", "Early access to new content"]')
ON CONFLICT (plan_name) DO NOTHING;

-- =====================================================
-- SCHEMA COMPLETE
-- =====================================================
-- This consolidated schema includes:
-- - Core user and course management
-- - Subscription system (user and guest)
-- - Course documents functionality
-- - Mentorship system with rejection reasons
-- - Assessment and progress tracking
-- - Payment processing
-- - Content management
-- - All necessary indexes and triggers
-- - Automated badge assignment
-- - Cleanup functions for expired subscriptions
-- =====================================================