-- Migration: Add Subscription System
-- Date: 2024
-- Description: Adds membership subscription functionality with 3-month discounted plans and user badges

-- Subscriptions table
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

-- User Badges table
CREATE TABLE IF NOT EXISTS user_badges (
    badge_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    badge_type VARCHAR(30) NOT NULL CHECK (badge_type IN ('3_MONTH_SUBSCRIBER', 'MONTHLY_SUBSCRIBER', 'PREMIUM_MEMBER', 'EARLY_ADOPTER')),
    badge_name VARCHAR(100) NOT NULL,
    badge_description TEXT,
    badge_color VARCHAR(7) DEFAULT '#FFD700', -- Hex color code
    badge_icon VARCHAR(50) DEFAULT 'crown', -- Icon identifier
    is_active BOOLEAN DEFAULT true,
    earned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE, -- NULL for permanent badges
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, badge_type)
);

-- Subscription Plans table (for reference and pricing)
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
    features JSONB, -- Array of features included in the plan
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert default subscription plans
INSERT INTO subscription_plans (plan_name, plan_type, duration_months, price, discount_percentage, description, features) VALUES
('Monthly Plan', 'MONTHLY', 1, 1200.00, 0, 'Standard monthly subscription', '["Access to all courses", "Monthly mentorship sessions", "Standard support"]'),
('3-Month Plan', '3_MONTH', 3, 1200.00, 0, '3-month subscription - All courses unlocked', '["Access to all courses", "Priority mentorship sessions", "Premium support", "3-month subscriber badge", "Early access to new content"]')
ON CONFLICT (plan_name) DO NOTHING;

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_end_date ON subscriptions(end_date);
CREATE INDEX IF NOT EXISTS idx_subscriptions_type ON subscriptions(subscription_type);
CREATE INDEX IF NOT EXISTS idx_user_badges_user_id ON user_badges(user_id);
CREATE INDEX IF NOT EXISTS idx_user_badges_type ON user_badges(badge_type);
CREATE INDEX IF NOT EXISTS idx_user_badges_active ON user_badges(is_active);
CREATE INDEX IF NOT EXISTS idx_subscription_plans_type ON subscription_plans(plan_type);
CREATE INDEX IF NOT EXISTS idx_subscription_plans_active ON subscription_plans(is_active);

-- Add update triggers
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_user_badges_updated_at BEFORE UPDATE ON user_badges FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_subscription_plans_updated_at BEFORE UPDATE ON subscription_plans FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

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

-- Function to check and update expired subscriptions (to be called by a cron job)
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

-- Add subscription_id to payments table to link payments with subscriptions
ALTER TABLE payments ADD COLUMN IF NOT EXISTS subscription_id UUID REFERENCES subscriptions(subscription_id) ON DELETE SET NULL;

-- Update the payments table constraint to allow subscription payments
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_check;
ALTER TABLE payments ADD CONSTRAINT payments_check 
    CHECK (
        (course_id IS NOT NULL AND mentorship_slot_id IS NULL AND subscription_id IS NULL) OR 
        (course_id IS NULL AND mentorship_slot_id IS NOT NULL AND subscription_id IS NULL) OR
        (course_id IS NULL AND mentorship_slot_id IS NULL AND subscription_id IS NOT NULL)
    );

-- Add index for subscription payments
CREATE INDEX IF NOT EXISTS idx_payments_subscription_id ON payments(subscription_id);

COMMIT;