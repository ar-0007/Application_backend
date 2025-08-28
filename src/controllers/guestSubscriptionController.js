const subscriptionService = require('../services/subscriptionService');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { getSupabaseClient } = require('../utils/supabaseClient');
const { v4: uuidv4 } = require('uuid');
const emailService = require('../services/emailService');

/**
 * Create a direct subscription purchase for guest users
 */
const createGuestSubscription = async (req, res) => {
  try {
    const supabase = getSupabaseClient();
    const { customerName, customerEmail, customerPhone, subscriptionType = 'MONTHLY' } = req.body;

    // Validate required fields
    if (!customerName || !customerEmail) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Customer name and email are required'
        }
      });
    }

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

    // Check if customer already has an active subscription
    const { data: existingSubscription } = await supabase
      .from('guest_subscriptions')
      .select('*')
      .eq('customer_email', customerEmail)
      .eq('status', 'ACTIVE')
      .gte('end_date', new Date().toISOString())
      .single();

    if (existingSubscription) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'ALREADY_SUBSCRIBED',
          message: 'Customer already has an active subscription'
        }
      });
    }

    // Generate subscription ID
    const subscriptionId = uuidv4();
    
    // Set subscription details based on type
    let price, durationMonths;
    if (subscriptionType === 'MONTHLY') {
      price = 1000.00;
      durationMonths = 1;
    } else { // 3_MONTH
      price = 2000.00;
      durationMonths = 3;
    }

    // Create guest subscription record
    const { data: subscription, error: subscriptionError } = await supabase
      .from('guest_subscriptions')
      .insert({
        subscription_id: subscriptionId,
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone,
        subscription_type: subscriptionType,
        price: price,
        duration_months: durationMonths,
        payment_status: 'PENDING',
        status: 'PENDING',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select()
      .single();

    if (subscriptionError) {
      console.error('Error creating guest subscription:', subscriptionError);
      return res.status(500).json({
        success: false,
        error: {
          code: 'SUBSCRIPTION_CREATION_FAILED',
          message: 'Failed to create subscription'
        }
      });
    }

    res.status(201).json({
      success: true,
      data: {
        subscription_id: subscriptionId,
        customer_name: customerName,
        customer_email: customerEmail,
        subscription_type: subscriptionType,
        price: price,
        payment_status: 'PENDING',
        checkout_url: `/subscription-checkout/${subscriptionId}`
      },
      message: 'Guest subscription created successfully. Redirecting to checkout...'
    });
  } catch (error) {
    console.error('Error creating guest subscription:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to create guest subscription'
      }
    });
  }
};

/**
 * Create payment intent for guest subscription
 */
const createSubscriptionPaymentIntent = async (req, res) => {
  try {
    const supabase = getSupabaseClient();
    const { subscriptionId } = req.body;

    // Get subscription details
    const { data: subscription, error: fetchError } = await supabase
      .from('guest_subscriptions')
      .select('*')
      .eq('subscription_id', subscriptionId)
      .single();

    if (fetchError || !subscription) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SUBSCRIPTION_NOT_FOUND',
          message: 'Subscription not found'
        }
      });
    }

    // Check if payment is already completed
    if (subscription.payment_status === 'PAID') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'PAYMENT_ALREADY_COMPLETED',
          message: 'Payment has already been completed for this subscription'
        }
      });
    }

    // Create Stripe payment intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(subscription.price * 100), // Convert to cents
      currency: 'usd',
      metadata: {
        subscription_id: subscriptionId,
        customer_email: subscription.customer_email,
        subscription_type: subscription.subscription_type,
        type: 'guest_subscription'
      },
      description: `${subscription.subscription_type === 'MONTHLY' ? 'Monthly' : '3-Month'} Subscription - ${subscription.customer_name}`
    });

    res.json({
      success: true,
      data: {
        client_secret: paymentIntent.client_secret,
        payment_intent_id: paymentIntent.id,
        amount: subscription.price,
        subscription_type: subscription.subscription_type
      },
      message: 'Payment intent created successfully'
    });
  } catch (error) {
    console.error('Error creating subscription payment intent:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'PAYMENT_INTENT_FAILED',
        message: 'Failed to create payment intent'
      }
    });
  }
};

/**
 * Get guest subscription by ID
 */
const getGuestSubscriptionById = async (req, res) => {
  try {
    const supabase = getSupabaseClient();
    const { subscriptionId } = req.params;

    const { data: subscription, error } = await supabase
      .from('guest_subscriptions')
      .select('*')
      .eq('subscription_id', subscriptionId)
      .single();

    if (error || !subscription) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'SUBSCRIPTION_NOT_FOUND',
          message: 'Subscription not found'
        }
      });
    }

    res.json({
      success: true,
      data: subscription,
      message: 'Subscription retrieved successfully'
    });
  } catch (error) {
    console.error('Error fetching guest subscription:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch subscription'
      }
    });
  }
};

/**
 * Update payment status for guest subscription
 */
const updatePaymentStatus = async (req, res) => {
  try {
    const supabase = getSupabaseClient();
    const { subscriptionId } = req.params;
    const { paymentStatus, paymentMethod, transactionId } = req.body;

    const updateData = {
      payment_status: paymentStatus,
      updated_at: new Date().toISOString()
    };

    if (paymentMethod) {
      updateData.payment_method = paymentMethod;
    }

    if (transactionId) {
      updateData.transaction_id = transactionId;
    }

    // If payment is successful, activate the subscription
    if (paymentStatus === 'PAID') {
      const startDate = new Date();
      const endDate = new Date();
      
      // Get subscription to determine duration
      const { data: subscription } = await supabase
        .from('guest_subscriptions')
        .select('duration_months')
        .eq('subscription_id', subscriptionId)
        .single();

      if (subscription) {
        endDate.setMonth(endDate.getMonth() + subscription.duration_months);
      }

      updateData.status = 'ACTIVE';
      updateData.start_date = startDate.toISOString();
      updateData.end_date = endDate.toISOString();
    }

    const { data: updatedSubscription, error } = await supabase
      .from('guest_subscriptions')
      .update(updateData)
      .eq('subscription_id', subscriptionId)
      .select()
      .single();

    if (error) {
      console.error('Error updating subscription payment status:', error);
      return res.status(500).json({
        success: false,
        error: {
          code: 'UPDATE_FAILED',
          message: 'Failed to update payment status'
        }
      });
    }

    // Send confirmation email if payment is successful
    if (paymentStatus === 'PAID') {
      try {
        await emailService.sendSubscriptionConfirmation({
          customerName: updatedSubscription.customer_name,
          customerEmail: updatedSubscription.customer_email,
          subscriptionType: updatedSubscription.subscription_type,
          startDate: updatedSubscription.start_date,
          endDate: updatedSubscription.end_date,
          price: updatedSubscription.price
        });
      } catch (emailError) {
        console.error('Error sending subscription confirmation email:', emailError);
        // Don't fail the request if email fails
      }
    }

    res.json({
      success: true,
      data: updatedSubscription,
      message: 'Payment status updated successfully'
    });
  } catch (error) {
    console.error('Error updating subscription payment status:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to update payment status'
      }
    });
  }
};

module.exports = {
  createGuestSubscription,
  createSubscriptionPaymentIntent,
  getGuestSubscriptionById,
  updatePaymentStatus
};