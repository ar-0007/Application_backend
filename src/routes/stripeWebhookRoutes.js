const express = require('express');
const router = express.Router();
const stripeService = require('../services/stripeService');
const guestCoursePurchaseService = require('../services/guestCoursePurchaseService');
const subscriptionService = require('../services/subscriptionService');
const { getSupabaseClient } = require('../utils/supabaseClient');

// Stripe webhook endpoint
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    // Verify webhook signature
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    const supabase = getSupabaseClient();
    
    // Handle the event
    switch (event.type) {
      case 'payment_intent.succeeded':
        const paymentIntent = event.data.object;
        const purchaseId = paymentIntent.metadata.purchase_id;
        const paymentType = paymentIntent.metadata.type;
        const userId = paymentIntent.metadata.userId;
        const subscriptionType = paymentIntent.metadata.subscriptionType;
        
        if (paymentType === 'subscription_payment' && userId && subscriptionType) {
          // Handle subscription payment
          try {
            // Update payment status in database
            const { data: payment, error: paymentError } = await supabase
              .from('payments')
              .update({
                status: 'completed',
                completed_at: new Date().toISOString()
              })
              .eq('payment_intent_id', paymentIntent.id)
              .eq('user_id', userId)
              .select()
              .single();

            if (paymentError) {
              console.error('Error updating subscription payment status:', paymentError);
            } else {
              // Create subscription
              const subscriptionResult = await subscriptionService.createSubscription(
                userId,
                subscriptionType,
                paymentIntent.id,
                paymentIntent.amount / 100 // Convert from cents
              );

              if (subscriptionResult.success) {
                // Update payment record with subscription ID
                await supabase
                  .from('payments')
                  .update({
                    subscription_id: subscriptionResult.data.subscription_id
                  })
                  .eq('payment_id', payment.payment_id);

                console.log(`Subscription created successfully for user ${userId}, subscription ID: ${subscriptionResult.data.subscription_id}`);
              } else {
                console.error('Error creating subscription:', subscriptionResult.error);
              }
            }
          } catch (error) {
            console.error('Error processing subscription payment webhook:', error);
          }
        } else if (purchaseId) {
          // Handle guest course purchase (with optional membership)
          await guestCoursePurchaseService.updatePaymentStatus(
            supabase,
            purchaseId,
            'PAID',
            'stripe',
            paymentIntent.id
          );
          
          // Check if membership was included in the purchase
          const membershipSelected = paymentIntent.metadata.membership_selected === 'true';
          const membershipType = paymentIntent.metadata.membership_type;
          const customerEmail = paymentIntent.receipt_email || paymentIntent.metadata.customer_email;
          
          if (membershipSelected && membershipType === '3_MONTH' && customerEmail) {
            console.log(`Processing 3-month membership subscription for guest purchase ${purchaseId}`);
            
            try {
              // Create or get user account for the customer
              let { data: user, error: userError } = await supabase
                .from('users')
                .select('user_id, email')
                .eq('email', customerEmail)
                .single();
              
              if (userError && userError.code === 'PGRST116') {
                // User doesn't exist, create one
                const { data: newUser, error: createError } = await supabase
                  .from('users')
                  .insert({
                    email: customerEmail,
                    first_name: paymentIntent.metadata.customer_name?.split(' ')[0] || 'Guest',
                    last_name: paymentIntent.metadata.customer_name?.split(' ').slice(1).join(' ') || 'User',
                    is_active: true,
                    created_at: new Date().toISOString()
                  })
                  .select()
                  .single();
                
                if (createError) {
                  console.error('Error creating user for membership:', createError);
                } else {
                  user = newUser;
                }
              }
              
              if (user) {
                // Create subscription record
                const subscriptionEndDate = new Date();
                subscriptionEndDate.setMonth(subscriptionEndDate.getMonth() + 3);
                
                const { data: subscription, error: subError } = await supabase
                  .from('subscriptions')
                  .insert({
                    user_id: user.user_id,
                    subscription_type: '3_MONTH',
                    start_date: new Date().toISOString(),
                    end_date: subscriptionEndDate.toISOString(),
                    status: 'active',
                    payment_method: 'stripe',
                    amount: paymentIntent.amount / 100,
                    created_at: new Date().toISOString()
                  })
                  .select()
                  .single();
                
                if (subError) {
                  console.error('Error creating subscription:', subError);
                } else {
                  console.log(`3-month subscription created for user ${user.user_id}`);
                  
                  // Grant access to all courses
                  await guestCoursePurchaseService.checkAndGrantSubscriptionAccess(
                    supabase,
                    customerEmail
                  );
                  
                  console.log(`All courses unlocked for ${customerEmail}`);
                }
              }
            } catch (error) {
              console.error('Error processing membership subscription:', error);
            }
          }
          
          console.log(`Payment succeeded for purchase ${purchaseId}`);
        } else {
          // Handle regular course payment
          try {
            const { error: updateError } = await supabase
              .from('payments')
              .update({
                status: 'completed',
                completed_at: new Date().toISOString()
              })
              .eq('payment_intent_id', paymentIntent.id);

            if (updateError) {
              console.error('Error updating payment status:', updateError);
            } else {
              console.log(`Payment succeeded for payment intent ${paymentIntent.id}`);
            }
          } catch (error) {
            console.error('Error processing regular payment webhook:', error);
          }
        }
        break;
        
      case 'payment_intent.payment_failed':
        const failedPayment = event.data.object;
        const failedPurchaseId = failedPayment.metadata.purchase_id;
        const failedPaymentType = failedPayment.metadata.type;
        const failedUserId = failedPayment.metadata.userId;
        
        if (failedPaymentType === 'subscription_payment' && failedUserId) {
          // Handle failed subscription payment
          try {
            const { error: updateError } = await supabase
              .from('payments')
              .update({
                status: 'failed',
                completed_at: new Date().toISOString()
              })
              .eq('payment_intent_id', failedPayment.id)
              .eq('user_id', failedUserId);

            if (updateError) {
              console.error('Error updating failed subscription payment status:', updateError);
            } else {
              console.log(`Subscription payment failed for user ${failedUserId}`);
            }
          } catch (error) {
            console.error('Error processing failed subscription payment webhook:', error);
          }
        } else if (failedPurchaseId) {
          // Handle failed guest course purchase
          await guestCoursePurchaseService.updatePaymentStatus(
            supabase,
            failedPurchaseId,
            'FAILED',
            'stripe',
            failedPayment.id
          );
          
          console.log(`Payment failed for purchase ${failedPurchaseId}`);
        } else {
          // Handle regular failed payment
          try {
            const { error: updateError } = await supabase
              .from('payments')
              .update({
                status: 'failed',
                completed_at: new Date().toISOString()
              })
              .eq('payment_intent_id', failedPayment.id);

            if (updateError) {
              console.error('Error updating failed payment status:', updateError);
            } else {
              console.log(`Payment failed for payment intent ${failedPayment.id}`);
            }
          } catch (error) {
            console.error('Error processing failed payment webhook:', error);
          }
        }
        break;
        
      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Error processing webhook:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

module.exports = router;