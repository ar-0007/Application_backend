-- Migration: Add Guest Subscription System
-- Date: 2024
-- Description: Adds guest subscription functionality for non-authenticated users

BEGIN;

-- Guest Subscriptions table for non-authenticated users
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

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_guest_subscriptions_email ON guest_subscriptions(customer_email);
CREATE INDEX IF NOT EXISTS idx_guest_subscriptions_status ON guest_subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_guest_subscriptions_payment_status ON guest_subscriptions(payment_status);
CREATE INDEX IF NOT EXISTS idx_guest_subscriptions_end_date ON guest_subscriptions(end_date);
CREATE INDEX IF NOT EXISTS idx_guest_subscriptions_type ON guest_subscriptions(subscription_type);
CREATE INDEX IF NOT EXISTS idx_guest_subscriptions_created_at ON guest_subscriptions(created_at);

-- Add update trigger for updated_at column
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_guest_subscriptions_updated_at 
    BEFORE UPDATE ON guest_subscriptions 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add constraint to prevent duplicate active subscriptions for same email
CREATE UNIQUE INDEX IF NOT EXISTS idx_guest_subscriptions_unique_active 
    ON guest_subscriptions(customer_email) 
    WHERE status = 'ACTIVE';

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

-- Add guest_subscription_id to payments table to link payments with guest subscriptions
ALTER TABLE payments ADD COLUMN IF NOT EXISTS guest_subscription_id UUID REFERENCES guest_subscriptions(subscription_id) ON DELETE SET NULL;

-- Update the payments table constraint to allow guest subscription payments
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_check;
ALTER TABLE payments ADD CONSTRAINT payments_check 
    CHECK (
        (course_id IS NOT NULL AND mentorship_slot_id IS NULL AND subscription_id IS NULL AND guest_subscription_id IS NULL) OR 
        (course_id IS NULL AND mentorship_slot_id IS NOT NULL AND subscription_id IS NULL AND guest_subscription_id IS NULL) OR
        (course_id IS NULL AND mentorship_slot_id IS NULL AND subscription_id IS NOT NULL AND guest_subscription_id IS NULL) OR
        (course_id IS NULL AND mentorship_slot_id IS NULL AND subscription_id IS NULL AND guest_subscription_id IS NOT NULL)
    );

-- Add index for guest subscription payments
CREATE INDEX IF NOT EXISTS idx_payments_guest_subscription_id ON payments(guest_subscription_id);

COMMIT;