const { getSupabaseClient } = require('../utils/supabaseClient');

class SubscriptionService {
  constructor() {
    this.supabase = getSupabaseClient();
  }

  /**
   * Get all available subscription plans
   * @returns {Promise<Object>} Available subscription plans
   */
  async getSubscriptionPlans() {
    try {
      const { data: plans, error } = await this.supabase
        .from('subscription_plans')
        .select('*')
        .eq('is_active', true)
        .order('price', { ascending: true });

      if (error) {
        throw new Error(`Failed to fetch subscription plans: ${error.message}`);
      }

      return {
        success: true,
        data: plans
      };
    } catch (error) {
      console.error('Error fetching subscription plans:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get subscription plan by type
   * @param {string} planType - MONTHLY or 3_MONTH
   * @returns {Promise<Object>} Subscription plan details
   */
  async getSubscriptionPlanByType(planType) {
    try {
      const { data: plan, error } = await this.supabase
        .from('subscription_plans')
        .select('*')
        .eq('plan_type', planType)
        .eq('is_active', true)
        .single();

      if (error) {
        // Handle PGRST116 error (no rows found) gracefully
        if (error.code === 'PGRST116') {
          return {
            success: false,
            error: 'Subscription plan not found'
          };
        }
        throw new Error(`Failed to fetch subscription plan: ${error.message}`);
      }

      return {
        success: true,
        data: plan
      };
    } catch (error) {
      console.error('Error fetching subscription plan:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Create a new subscription
   * @param {string} userId - User ID
   * @param {string} subscriptionType - MONTHLY or 3_MONTH
   * @param {string} paymentIntentId - Stripe payment intent ID
   * @param {number} amountPaid - Amount paid
   * @returns {Promise<Object>} Created subscription
   */
  async createSubscription(userId, subscriptionType, paymentIntentId, amountPaid) {
    try {
      // Validate subscription type
      if (!['MONTHLY', '3_MONTH'].includes(subscriptionType)) {
        throw new Error('Invalid subscription type');
      }

      // Get plan details to calculate end date
      const planResult = await this.getSubscriptionPlanByType(subscriptionType);
      if (!planResult.success) {
        throw new Error('Invalid subscription plan');
      }

      const plan = planResult.data;
      const startDate = new Date();
      const endDate = new Date();
      endDate.setMonth(endDate.getMonth() + plan.duration_months);

      // Check if user already has an active subscription
      const existingSubscription = await this.getUserActiveSubscription(userId);
      if (existingSubscription.success && existingSubscription.data) {
        throw new Error('User already has an active subscription');
      }

      // Create subscription
      const { data: subscription, error } = await this.supabase
        .from('subscriptions')
        .insert({
          user_id: userId,
          subscription_type: subscriptionType,
          status: 'ACTIVE',
          start_date: startDate.toISOString(),
          end_date: endDate.toISOString(),
          amount_paid: amountPaid,
          payment_intent_id: paymentIntentId,
          auto_renew: false
        })
        .select()
        .single();

      if (error) {
        throw new Error(`Failed to create subscription: ${error.message}`);
      }

      return {
        success: true,
        data: subscription
      };
    } catch (error) {
      console.error('Error creating subscription:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get user's active subscription
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Active subscription or null
   */
  async getUserActiveSubscription(userId) {
    try {
      const { data: subscription, error } = await this.supabase
        .from('subscriptions')
        .select(`
          *,
          subscription_plans!inner(
            plan_name,
            description,
            features
          )
        `)
        .eq('user_id', userId)
        .eq('status', 'ACTIVE')
        .gte('end_date', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        throw new Error(`Failed to fetch user subscription: ${error.message}`);
      }

      return {
        success: true,
        data: subscription
      };
    } catch (error) {
      console.error('Error fetching user subscription:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get user's subscription history
   * @param {string} userId - User ID
   * @param {number} page - Page number
   * @param {number} limit - Items per page
   * @returns {Promise<Object>} Subscription history
   */
  async getUserSubscriptionHistory(userId, page = 1, limit = 10) {
    try {
      const offset = (page - 1) * limit;

      const { data: subscriptions, error } = await this.supabase
        .from('subscriptions')
        .select(`
          *,
          subscription_plans!inner(
            plan_name,
            description
          )
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) {
        throw new Error(`Failed to fetch subscription history: ${error.message}`);
      }

      // Get total count
      const { count, error: countError } = await this.supabase
        .from('subscriptions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);

      if (countError) {
        throw new Error(`Failed to fetch subscription count: ${countError.message}`);
      }

      return {
        success: true,
        data: {
          subscriptions,
          pagination: {
            page,
            limit,
            total: count,
            totalPages: Math.ceil(count / limit)
          }
        }
      };
    } catch (error) {
      console.error('Error fetching subscription history:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Cancel user's active subscription
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Cancellation result
   */
  async cancelSubscription(userId) {
    try {
      const { data: subscription, error } = await this.supabase
        .from('subscriptions')
        .update({
          status: 'CANCELLED',
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
        .eq('status', 'ACTIVE')
        .select()
        .single();

      if (error) {
        // Handle PGRST116 error (no rows found) gracefully
        if (error.code === 'PGRST116') {
          return {
            success: false,
            error: 'No active subscription found to cancel'
          };
        }
        throw new Error(`Failed to cancel subscription: ${error.message}`);
      }

      return {
        success: true,
        data: subscription
      };
    } catch (error) {
      console.error('Error cancelling subscription:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Check if user has active subscription
   * @param {string} userId - User ID
   * @returns {Promise<boolean>} True if user has active subscription
   */
  async hasActiveSubscription(userId) {
    try {
      const result = await this.getUserActiveSubscription(userId);
      return result.success && result.data !== null;
    } catch (error) {
      console.error('Error checking active subscription:', error);
      return false;
    }
  }

  /**
   * Get user's badges
   * @param {string} userId - User ID
   * @returns {Promise<Object>} User badges
   */
  async getUserBadges(userId) {
    try {
      const { data: badges, error } = await this.supabase
        .from('user_badges')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true)
        .order('earned_at', { ascending: false });

      if (error) {
        throw new Error(`Failed to fetch user badges: ${error.message}`);
      }

      return {
        success: true,
        data: badges
      };
    } catch (error) {
      console.error('Error fetching user badges:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Assign badge to user
   * @param {string} userId - User ID
   * @param {string} badgeType - Badge type
   * @param {string} badgeName - Badge name
   * @param {string} description - Badge description
   * @param {string} color - Badge color (hex)
   * @param {string} icon - Badge icon
   * @param {Date} expiresAt - Badge expiration date (optional)
   * @returns {Promise<Object>} Assigned badge
   */
  async assignBadge(userId, badgeType, badgeName, description, color = '#FFD700', icon = 'crown', expiresAt = null) {
    try {
      const { data: badge, error } = await this.supabase
        .from('user_badges')
        .upsert({
          user_id: userId,
          badge_type: badgeType,
          badge_name: badgeName,
          badge_description: description,
          badge_color: color,
          badge_icon: icon,
          is_active: true,
          expires_at: expiresAt ? expiresAt.toISOString() : null,
          earned_at: new Date().toISOString()
        }, {
          onConflict: 'user_id,badge_type'
        })
        .select()
        .single();

      if (error) {
        throw new Error(`Failed to assign badge: ${error.message}`);
      }

      return {
        success: true,
        data: badge
      };
    } catch (error) {
      console.error('Error assigning badge:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Update expired subscriptions (to be called by cron job)
   * @returns {Promise<Object>} Update result
   */
  async updateExpiredSubscriptions() {
    try {
      // Call the database function
      const { data, error } = await this.supabase
        .rpc('update_expired_subscriptions');

      if (error) {
        throw new Error(`Failed to update expired subscriptions: ${error.message}`);
      }

      return {
        success: true,
        data: {
          updatedCount: data
        }
      };
    } catch (error) {
      console.error('Error updating expired subscriptions:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Validate subscription pricing
   * @param {string} subscriptionType - MONTHLY or 3_MONTH
   * @param {number} amount - Amount to validate
   * @returns {Promise<boolean>} True if amount is valid
   */
  async validateSubscriptionPricing(subscriptionType, amount) {
    try {
      const planResult = await this.getSubscriptionPlanByType(subscriptionType);
      if (!planResult.success) {
        return false;
      }

      const expectedAmount = parseFloat(planResult.data.price);
      const providedAmount = parseFloat(amount);

      // Allow for small floating point differences
      return Math.abs(expectedAmount - providedAmount) < 0.01;
    } catch (error) {
      console.error('Error validating subscription pricing:', error);
      return false;
    }
  }

  /**
   * Get subscription statistics for admin
   * @returns {Promise<Object>} Subscription statistics
   */
  async getSubscriptionStatistics() {
    try {
      // Get total active subscriptions
      const { count: activeCount, error: activeError } = await this.supabase
        .from('subscriptions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'ACTIVE');

      if (activeError) {
        throw new Error(`Failed to fetch active subscriptions: ${activeError.message}`);
      }

      // Get subscriptions by type
      const { data: byType, error: typeError } = await this.supabase
        .from('subscriptions')
        .select('subscription_type')
        .eq('status', 'ACTIVE');

      if (typeError) {
        throw new Error(`Failed to fetch subscriptions by type: ${typeError.message}`);
      }

      const monthlyCount = byType.filter(s => s.subscription_type === 'MONTHLY').length;
      const threeMonthCount = byType.filter(s => s.subscription_type === '3_MONTH').length;

      // Get total revenue
      const { data: revenue, error: revenueError } = await this.supabase
        .from('subscriptions')
        .select('amount_paid')
        .eq('status', 'ACTIVE');

      if (revenueError) {
        throw new Error(`Failed to fetch revenue data: ${revenueError.message}`);
      }

      const totalRevenue = revenue.reduce((sum, sub) => sum + parseFloat(sub.amount_paid), 0);

      return {
        success: true,
        data: {
          totalActiveSubscriptions: activeCount,
          monthlySubscriptions: monthlyCount,
          threeMonthSubscriptions: threeMonthCount,
          totalRevenue: totalRevenue,
          averageRevenuePerUser: activeCount > 0 ? totalRevenue / activeCount : 0
        }
      };
    } catch (error) {
      console.error('Error fetching subscription statistics:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = new SubscriptionService();