const express = require('express');
const subscriptionController = require('../controllers/subscriptionController');
const { authenticateToken, requireRole } = require('../middleware/restAuthMiddleware');
const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     SubscriptionPlan:
 *       type: object
 *       properties:
 *         plan_id:
 *           type: string
 *           description: Unique identifier for the subscription plan
 *         plan_name:
 *           type: string
 *           description: Name of the subscription plan
 *         plan_type:
 *           type: string
 *           enum: [MONTHLY, 3_MONTH]
 *           description: Type of subscription plan
 *         price:
 *           type: number
 *           description: Price of the subscription plan
 *         duration_months:
 *           type: integer
 *           description: Duration of the subscription in months
 *         features:
 *           type: object
 *           description: Features included in the plan
 *         is_active:
 *           type: boolean
 *           description: Whether the plan is currently active
 *         created_at:
 *           type: string
 *           format: date-time
 *           description: Plan creation timestamp
 *         updated_at:
 *           type: string
 *           format: date-time
 *           description: Plan last update timestamp
 *     
 *     Subscription:
 *       type: object
 *       properties:
 *         subscription_id:
 *           type: string
 *           description: Unique identifier for the subscription
 *         user_id:
 *           type: string
 *           description: ID of the subscribed user
 *         subscription_type:
 *           type: string
 *           enum: [MONTHLY, 3_MONTH]
 *           description: Type of subscription
 *         status:
 *           type: string
 *           enum: [ACTIVE, EXPIRED, CANCELLED]
 *           description: Current status of the subscription
 *         start_date:
 *           type: string
 *           format: date-time
 *           description: Subscription start date
 *         end_date:
 *           type: string
 *           format: date-time
 *           description: Subscription end date
 *         amount_paid:
 *           type: number
 *           description: Amount paid for the subscription
 *         payment_intent_id:
 *           type: string
 *           description: Stripe payment intent ID
 *         created_at:
 *           type: string
 *           format: date-time
 *           description: Subscription creation timestamp
 *         updated_at:
 *           type: string
 *           format: date-time
 *           description: Subscription last update timestamp
 *     
 *     UserBadge:
 *       type: object
 *       properties:
 *         badge_id:
 *           type: string
 *           description: Unique identifier for the badge
 *         user_id:
 *           type: string
 *           description: ID of the user who owns the badge
 *         badge_type:
 *           type: string
 *           enum: [MONTHLY_SUBSCRIBER, 3_MONTH_SUBSCRIBER, PREMIUM_MEMBER]
 *           description: Type of badge
 *         badge_name:
 *           type: string
 *           description: Display name of the badge
 *         badge_description:
 *           type: string
 *           description: Description of the badge
 *         badge_icon:
 *           type: string
 *           description: Icon or image URL for the badge
 *         is_active:
 *           type: boolean
 *           description: Whether the badge is currently active
 *         earned_at:
 *           type: string
 *           format: date-time
 *           description: When the badge was earned
 *         expires_at:
 *           type: string
 *           format: date-time
 *           description: When the badge expires (if applicable)
 *     
 *     PaymentIntent:
 *       type: object
 *       properties:
 *         client_secret:
 *           type: string
 *           description: Stripe client secret for payment confirmation
 *         payment_intent_id:
 *           type: string
 *           description: Stripe payment intent ID
 *         amount:
 *           type: number
 *           description: Payment amount
 *         currency:
 *           type: string
 *           description: Payment currency
 *         payment_id:
 *           type: string
 *           description: Internal payment record ID
 *         plan:
 *           $ref: '#/components/schemas/SubscriptionPlan'
 *     
 *     SubscriptionStatistics:
 *       type: object
 *       properties:
 *         total_subscriptions:
 *           type: integer
 *           description: Total number of subscriptions
 *         active_subscriptions:
 *           type: integer
 *           description: Number of active subscriptions
 *         monthly_subscriptions:
 *           type: integer
 *           description: Number of monthly subscriptions
 *         three_month_subscriptions:
*           type: integer
*           description: Number of 3-month subscriptions
 *         total_revenue:
 *           type: number
 *           description: Total revenue from subscriptions
 *         monthly_revenue:
 *           type: number
 *           description: Revenue from monthly subscriptions
 *         three_month_revenue:
*           type: number
*           description: Revenue from 3-month subscriptions
 */

/**
 * @swagger
 * /api/subscriptions/plans:
 *   get:
 *     summary: Get all available subscription plans
 *     tags: [Subscriptions]
 *     responses:
 *       200:
 *         description: Subscription plans retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/SubscriptionPlan'
 *                 message:
 *                   type: string
 *                   example: "Subscription plans retrieved successfully"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: object
 *                   properties:
 *                     code:
 *                       type: string
 *                       example: "FETCH_PLANS_FAILED"
 *                     message:
 *                       type: string
 *                       example: "Failed to fetch subscription plans"
 */
router.get('/plans', subscriptionController.getSubscriptionPlans);

/**
 * @swagger
 * /api/subscriptions/create-payment-intent:
 *   post:
 *     summary: Create payment intent for subscription
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - subscriptionType
 *             properties:
 *               subscriptionType:
 *                 type: string
 *                 enum: [MONTHLY, 3_MONTH]
*                 description: Type of subscription to purchase
 *                 example: "3_MONTH"
 *               currency:
 *                 type: string
 *                 description: "Payment currency (default: usd)"
 *                 example: "usd"
 *     responses:
 *       200:
 *         description: Payment intent created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/PaymentIntent'
 *                 message:
 *                   type: string
 *                   example: "Subscription payment intent created successfully"
 *       400:
 *         description: Invalid request parameters
 *       403:
 *         description: User account blocked
 *       409:
 *         description: User already has active subscription
 *       500:
 *         description: Internal server error
 */
router.post('/create-payment-intent', authenticateToken, subscriptionController.createSubscriptionPaymentIntent);

/**
 * @swagger
 * /api/subscriptions/confirm-payment:
 *   post:
 *     summary: Confirm subscription payment and create subscription
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - paymentIntentId
 *               - subscriptionType
 *             properties:
 *               paymentIntentId:
 *                 type: string
 *                 description: Stripe payment intent ID
 *                 example: "pi_1234567890abcdef"
 *               subscriptionType:
 *                 type: string
 *                 enum: [MONTHLY, QUARTERLY]
 *                 description: Type of subscription
 *                 example: "QUARTERLY"
 *     responses:
 *       200:
 *         description: Subscription created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     subscription:
 *                       $ref: '#/components/schemas/Subscription'
 *                     payment:
 *                       type: object
 *                       description: Payment record details
 *                     badges:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/UserBadge'
 *                 message:
 *                   type: string
 *                   example: "Subscription created successfully"
 *       400:
 *         description: Invalid request or payment not completed
 *       404:
 *         description: Payment record not found
 *       500:
 *         description: Internal server error
 */
router.post('/confirm-payment', authenticateToken, subscriptionController.confirmSubscriptionPayment);

/**
 * @swagger
 * /api/subscriptions/my-subscription:
 *   get:
 *     summary: Get current user's subscription status
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Subscription status retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     subscription:
 *                       $ref: '#/components/schemas/Subscription'
 *                     badges:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/UserBadge'
 *                     hasActiveSubscription:
 *                       type: boolean
 *                       description: Whether user has an active subscription
 *                 message:
 *                   type: string
 *                   example: "Subscription status retrieved successfully"
 *       500:
 *         description: Internal server error
 */
router.get('/my-subscription', authenticateToken, subscriptionController.getUserSubscription);

/**
 * @swagger
 * /api/subscriptions/history:
 *   get:
 *     summary: Get user's subscription history
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number for pagination
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *         description: Number of items per page
 *     responses:
 *       200:
 *         description: Subscription history retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     subscriptions:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/Subscription'
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         limit:
 *                           type: integer
 *                         total:
 *                           type: integer
 *                         totalPages:
 *                           type: integer
 *                 message:
 *                   type: string
 *                   example: "Subscription history retrieved successfully"
 *       400:
 *         description: Invalid pagination parameters
 *       500:
 *         description: Internal server error
 */
router.get('/history', authenticateToken, subscriptionController.getUserSubscriptionHistory);

/**
 * @swagger
 * /api/subscriptions/cancel:
 *   post:
 *     summary: Cancel user's active subscription
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Subscription cancelled successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/Subscription'
 *                 message:
 *                   type: string
 *                   example: "Subscription cancelled successfully"
 *       500:
 *         description: Internal server error
 */
router.post('/cancel', authenticateToken, subscriptionController.cancelSubscription);

/**
 * @swagger
 * /api/subscriptions/badges:
 *   get:
 *     summary: Get user's badges
 *     tags: [Subscriptions]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User badges retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/UserBadge'
 *                 message:
 *                   type: string
 *                   example: "User badges retrieved successfully"
 *       500:
 *         description: Internal server error
 */
router.get('/badges', authenticateToken, subscriptionController.getUserBadges);

/**
 * @swagger
 * /api/subscriptions/admin/statistics:
 *   get:
 *     summary: Get subscription statistics (Admin only)
 *     tags: [Subscriptions, Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Subscription statistics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/SubscriptionStatistics'
 *                 message:
 *                   type: string
 *                   example: "Subscription statistics retrieved successfully"
 *       403:
 *         description: Insufficient permissions (Admin access required)
 *       500:
 *         description: Internal server error
 */
router.get('/admin/statistics', authenticateToken, requireRole(['ADMIN']), subscriptionController.getSubscriptionStatistics);

/**
 * @swagger
 * /api/subscriptions/admin/update-expired:
 *   post:
 *     summary: Manually update expired subscriptions (Admin only)
 *     tags: [Subscriptions, Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Expired subscriptions updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     updated_count:
 *                       type: integer
 *                       description: Number of subscriptions updated
 *                 message:
 *                   type: string
 *                   example: "Expired subscriptions updated successfully"
 *       403:
 *         description: Insufficient permissions (Admin access required)
 *       500:
 *         description: Internal server error
 */
router.post('/admin/update-expired', authenticateToken, requireRole(['ADMIN']), subscriptionController.updateExpiredSubscriptions);

module.exports = router;