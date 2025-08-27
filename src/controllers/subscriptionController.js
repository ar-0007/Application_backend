const subscriptionService = require('../services/subscriptionService');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { getSupabaseClient } = require('../utils/supabaseClient');

/**
 * Get all available subscription plans
 */
const getSubscriptionPlans = async (req, res) => {
  try {
    const result = await subscriptionService.getSubscriptionPlans();
    
    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_PLANS_FAILED',
          message: result.error
        }
      });
    }

    res.status(200).json({
      success: true,
      data: result.data,
      message: 'Subscription plans retrieved successfully'
    });
  } catch (error) {
    console.error('Error fetching subscription plans:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred'
      }
    });
  }
};

/**
 * Create subscription payment intent
 */
const createSubscriptionPaymentIntent = async (req, res) => {
  try {
    const { subscriptionType, currency = 'usd' } = req.body;
    const userId = req.user.user_id;

    // Validate subscription type
    if (!['MONTHLY', '3_MONTH'].includes(subscriptionType)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_SUBSCRIPTION_TYPE',
          message: 'Subscription type must be MONTHLY or 3_MONTH'
        }
      });
    }

    // Check if user is blocked
    const supabase = getSupabaseClient();
    const { data: user } = await supabase
      .from('users')
      .select('is_active')
      .eq('user_id', userId)
      .single();

    if (user && !user.is_active) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'USER_BLOCKED',
          message: 'Your account has been blocked. Please contact support.'
        }
      });
    }

    // Check if user already has an active subscription
    const existingSubscription = await subscriptionService.getUserActiveSubscription(userId);
    if (existingSubscription.success && existingSubscription.data) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'ALREADY_SUBSCRIBED',
          message: 'User already has an active subscription'
        }
      });
    }

    // Get subscription plan details
    const planResult = await subscriptionService.getSubscriptionPlanByType(subscriptionType);
    if (!planResult.success) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'PLAN_NOT_FOUND',
          message: 'Subscription plan not found'
        }
      });
    }

    const plan = planResult.data;
    const amount = plan.price;

    // Create payment intent with Stripe
    let paymentIntent;
    
    if (stripe) {
      try {
        paymentIntent = await stripe.paymentIntents.create({
          amount: Math.round(amount * 100), // Convert to cents
          currency: currency.toLowerCase(),
          metadata: {
            userId,
            subscriptionType,
            type: 'subscription_payment'
          },
          description: `${plan.plan_name} - ${subscriptionType} Subscription`
        });
      } catch (stripeError) {
        console.log('⚠️  Stripe error, falling back to development mode:', stripeError.message);
        // Fall back to simulated payment intent
        paymentIntent = {
          id: `pi_dev_sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          client_secret: `pi_dev_sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}_secret_${Math.random().toString(36).substr(2, 9)}`,
          amount: Math.round(amount * 100),
          currency: currency.toLowerCase(),
          metadata: {
            userId,
            subscriptionType,
            type: 'subscription_payment'
          }
        };
      }
    } else {
      // Simulated payment intent for development
      paymentIntent = {
        id: `pi_dev_sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        client_secret: `pi_dev_sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}_secret_${Math.random().toString(36).substr(2, 9)}`,
        amount: Math.round(amount * 100),
        currency: currency.toLowerCase(),
        metadata: {
          userId,
          subscriptionType,
          type: 'subscription_payment'
        }
      };
    }

    // Store payment record in database
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .insert({
        user_id: userId,
        amount,
        currency: currency.toUpperCase(),
        payment_method: 'stripe',
        payment_intent_id: paymentIntent.id,
        status: 'pending'
      })
      .select()
      .single();

    if (paymentError) {
      console.error('Error creating payment record:', paymentError);
      return res.status(500).json({
        success: false,
        error: {
          code: 'PAYMENT_CREATION_FAILED',
          message: 'Failed to create payment record'
        }
      });
    }

    res.status(200).json({
      success: true,
      data: {
        client_secret: paymentIntent.client_secret,
        payment_intent_id: paymentIntent.id,
        amount,
        currency: currency.toUpperCase(),
        payment_id: payment.payment_id,
        plan: plan
      },
      message: 'Subscription payment intent created successfully'
    });

  } catch (error) {
    console.error('Error creating subscription payment intent:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred'
      }
    });
  }
};

/**
 * Confirm subscription payment and create subscription
 */
const confirmSubscriptionPayment = async (req, res) => {
  try {
    const { paymentIntentId, subscriptionType } = req.body;
    const userId = req.user.user_id;

    // Validate subscription type
    if (!['MONTHLY', '3_MONTH'].includes(subscriptionType)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_SUBSCRIPTION_TYPE',
          message: 'Subscription type must be MONTHLY or 3_MONTH'
        }
      });
    }

    const supabase = getSupabaseClient();

    // Retrieve payment intent from Stripe or simulate for development
    let paymentIntent;
    
    if (stripe && !paymentIntentId.startsWith('pi_dev_')) {
      paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
      
      if (paymentIntent.status !== 'succeeded') {
        return res.status(400).json({
          success: false,
          error: {
            code: 'PAYMENT_NOT_COMPLETED',
            message: 'Payment has not been completed successfully'
          }
        });
      }
    } else {
      // Simulated payment intent for development
      paymentIntent = {
        status: 'succeeded',
        metadata: {
          userId,
          subscriptionType,
          type: 'subscription_payment'
        }
      };
    }

    // Update payment status in database
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString()
      })
      .eq('payment_intent_id', paymentIntentId)
      .eq('user_id', userId)
      .select()
      .single();

    if (paymentError || !payment) {
      console.error('Error updating payment status:', paymentError);
      return res.status(404).json({
        success: false,
        error: {
          code: 'PAYMENT_NOT_FOUND',
          message: 'Payment record not found'
        }
      });
    }

    // Create subscription
    const subscriptionResult = await subscriptionService.createSubscription(
      userId,
      subscriptionType,
      paymentIntentId,
      payment.amount
    );

    if (!subscriptionResult.success) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'SUBSCRIPTION_CREATION_FAILED',
          message: subscriptionResult.error
        }
      });
    }

    // Update payment record with subscription ID
    await supabase
      .from('payments')
      .update({
        subscription_id: subscriptionResult.data.subscription_id
      })
      .eq('payment_id', payment.payment_id);

    // Get user badges
    const badgesResult = await subscriptionService.getUserBadges(userId);

    res.status(200).json({
      success: true,
      data: {
        subscription: subscriptionResult.data,
        payment: payment,
        badges: badgesResult.success ? badgesResult.data : []
      },
      message: 'Subscription created successfully'
    });

  } catch (error) {
    console.error('Error confirming subscription payment:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred'
      }
    });
  }
};

/**
 * Get user's current subscription status
 */
const getUserSubscription = async (req, res) => {
  try {
    const userId = req.user.user_id;

    const result = await subscriptionService.getUserActiveSubscription(userId);
    
    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_SUBSCRIPTION_FAILED',
          message: result.error
        }
      });
    }

    // Get user badges
    const badgesResult = await subscriptionService.getUserBadges(userId);

    res.status(200).json({
      success: true,
      data: {
        subscription: result.data,
        badges: badgesResult.success ? badgesResult.data : [],
        hasActiveSubscription: result.data !== null
      },
      message: 'Subscription status retrieved successfully'
    });
  } catch (error) {
    console.error('Error fetching user subscription:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred'
      }
    });
  }
};

/**
 * Get user's subscription history
 */
const getUserSubscriptionHistory = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;

    // Validate pagination parameters
    if (page < 1 || limit < 1 || limit > 100) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_PAGINATION',
          message: 'Invalid pagination parameters'
        }
      });
    }

    const result = await subscriptionService.getUserSubscriptionHistory(userId, page, limit);
    
    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_HISTORY_FAILED',
          message: result.error
        }
      });
    }

    res.status(200).json({
      success: true,
      data: result.data,
      message: 'Subscription history retrieved successfully'
    });
  } catch (error) {
    console.error('Error fetching subscription history:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred'
      }
    });
  }
};

/**
 * Cancel user's active subscription
 */
const cancelSubscription = async (req, res) => {
  try {
    const userId = req.user.user_id;

    const result = await subscriptionService.cancelSubscription(userId);
    
    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'CANCELLATION_FAILED',
          message: result.error
        }
      });
    }

    res.status(200).json({
      success: true,
      data: result.data,
      message: 'Subscription cancelled successfully'
    });
  } catch (error) {
    console.error('Error cancelling subscription:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred'
      }
    });
  }
};

/**
 * Get user's badges
 */
const getUserBadges = async (req, res) => {
  try {
    const userId = req.user.user_id;

    const result = await subscriptionService.getUserBadges(userId);
    
    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_BADGES_FAILED',
          message: result.error
        }
      });
    }

    res.status(200).json({
      success: true,
      data: result.data,
      message: 'User badges retrieved successfully'
    });
  } catch (error) {
    console.error('Error fetching user badges:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred'
      }
    });
  }
};

/**
 * Admin: Get subscription statistics
 */
const getSubscriptionStatistics = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: 'Admin access required'
        }
      });
    }

    const result = await subscriptionService.getSubscriptionStatistics();
    
    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_STATISTICS_FAILED',
          message: result.error
        }
      });
    }

    res.status(200).json({
      success: true,
      data: result.data,
      message: 'Subscription statistics retrieved successfully'
    });
  } catch (error) {
    console.error('Error fetching subscription statistics:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred'
      }
    });
  }
};

/**
 * Admin: Update expired subscriptions (manual trigger)
 */
const updateExpiredSubscriptions = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: 'Admin access required'
        }
      });
    }

    const result = await subscriptionService.updateExpiredSubscriptions();
    
    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'UPDATE_FAILED',
          message: result.error
        }
      });
    }

    res.status(200).json({
      success: true,
      data: result.data,
      message: 'Expired subscriptions updated successfully'
    });
  } catch (error) {
    console.error('Error updating expired subscriptions:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred'
      }
    });
  }
};

module.exports = {
  getSubscriptionPlans,
  createSubscriptionPaymentIntent,
  confirmSubscriptionPayment,
  getUserSubscription,
  getUserSubscriptionHistory,
  cancelSubscription,
  getUserBadges,
  getSubscriptionStatistics,
  updateExpiredSubscriptions
};