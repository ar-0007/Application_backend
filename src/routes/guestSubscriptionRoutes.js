const express = require('express');
const guestSubscriptionController = require('../controllers/guestSubscriptionController');
const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     GuestSubscriptionRequest:
 *       type: object
 *       required:
 *         - customerName
 *         - customerEmail
 *       properties:
 *         customerName:
 *           type: string
 *           description: Customer's full name
 *         customerEmail:
 *           type: string
 *           format: email
 *           description: Customer's email address
 *         customerPhone:
 *           type: string
 *           description: Customer's phone number (optional)
 *         subscriptionType:
 *           type: string
 *           enum: [MONTHLY, 3_MONTH]
 *           default: MONTHLY
 *           description: Type of subscription
 *     
 *     GuestSubscription:
 *       type: object
 *       properties:
 *         subscription_id:
 *           type: string
 *           format: uuid
 *           description: Unique subscription identifier
 *         customer_name:
 *           type: string
 *           description: Customer's full name
 *         customer_email:
 *           type: string
 *           format: email
 *           description: Customer's email address
 *         customer_phone:
 *           type: string
 *           description: Customer's phone number
 *         subscription_type:
 *           type: string
 *           enum: [MONTHLY, 3_MONTH]
 *           description: Type of subscription
 *         price:
 *           type: number
 *           description: Subscription price
 *         duration_months:
 *           type: integer
 *           description: Duration in months
 *         payment_status:
 *           type: string
 *           enum: [PENDING, PAID, FAILED, REFUNDED]
 *           description: Payment status
 *         status:
 *           type: string
 *           enum: [PENDING, ACTIVE, EXPIRED, CANCELLED]
 *           description: Subscription status
 *         start_date:
 *           type: string
 *           format: date-time
 *           description: Subscription start date
 *         end_date:
 *           type: string
 *           format: date-time
 *           description: Subscription end date
 *         created_at:
 *           type: string
 *           format: date-time
 *           description: Creation timestamp
 *         updated_at:
 *           type: string
 *           format: date-time
 *           description: Last update timestamp
 *
 *     PaymentIntentRequest:
 *       type: object
 *       required:
 *         - subscriptionId
 *       properties:
 *         subscriptionId:
 *           type: string
 *           format: uuid
 *           description: Subscription ID to create payment for
 *
 *     PaymentStatusUpdate:
 *       type: object
 *       required:
 *         - paymentStatus
 *       properties:
 *         paymentStatus:
 *           type: string
 *           enum: [PENDING, PAID, FAILED, REFUNDED]
 *           description: New payment status
 *         paymentMethod:
 *           type: string
 *           description: Payment method used
 *         transactionId:
 *           type: string
 *           description: Transaction ID from payment processor
 */

/**
 * @swagger
 * /api/guest-subscriptions:
 *   post:
 *     summary: Create a new guest subscription
 *     tags: [Guest Subscriptions]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/GuestSubscriptionRequest'
 *     responses:
 *       201:
 *         description: Subscription created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     subscription_id:
 *                       type: string
 *                     customer_name:
 *                       type: string
 *                     customer_email:
 *                       type: string
 *                     subscription_type:
 *                       type: string
 *                     price:
 *                       type: number
 *                     payment_status:
 *                       type: string
 *                     checkout_url:
 *                       type: string
 *                 message:
 *                   type: string
 *       400:
 *         description: Validation error
 *       409:
 *         description: Customer already has active subscription
 *       500:
 *         description: Internal server error
 */
router.post('/', guestSubscriptionController.createGuestSubscription);

/**
 * @swagger
 * /api/guest-subscriptions/payment-intent:
 *   post:
 *     summary: Create payment intent for guest subscription
 *     tags: [Guest Subscriptions]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PaymentIntentRequest'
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
 *                 data:
 *                   type: object
 *                   properties:
 *                     client_secret:
 *                       type: string
 *                     payment_intent_id:
 *                       type: string
 *                     amount:
 *                       type: number
 *                     subscription_type:
 *                       type: string
 *                 message:
 *                   type: string
 *       400:
 *         description: Payment already completed or validation error
 *       404:
 *         description: Subscription not found
 *       500:
 *         description: Internal server error
 */
router.post('/payment-intent', guestSubscriptionController.createSubscriptionPaymentIntent);

/**
 * @swagger
 * /api/guest-subscriptions/{subscriptionId}:
 *   get:
 *     summary: Get guest subscription by ID
 *     tags: [Guest Subscriptions]
 *     parameters:
 *       - in: path
 *         name: subscriptionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Subscription ID
 *     responses:
 *       200:
 *         description: Subscription retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/GuestSubscription'
 *                 message:
 *                   type: string
 *       404:
 *         description: Subscription not found
 *       500:
 *         description: Internal server error
 */
router.get('/:subscriptionId', guestSubscriptionController.getGuestSubscriptionById);

/**
 * @swagger
 * /api/guest-subscriptions/{subscriptionId}/payment-status:
 *   put:
 *     summary: Update payment status for guest subscription
 *     tags: [Guest Subscriptions]
 *     parameters:
 *       - in: path
 *         name: subscriptionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Subscription ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PaymentStatusUpdate'
 *     responses:
 *       200:
 *         description: Payment status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/GuestSubscription'
 *                 message:
 *                   type: string
 *       404:
 *         description: Subscription not found
 *       500:
 *         description: Internal server error
 */
router.put('/:subscriptionId/payment-status', guestSubscriptionController.updatePaymentStatus);

module.exports = router;