import express, { Request, Response, NextFunction, Router } from 'express';
import { prisma } from '../lib/prisma';
import { getEnvConfig } from '../config/env';
import { processRazorpayWebhookEvent } from '../modules/checkout/razorpayGateway';

const router = Router();

/**
 * Razorpay asynchronous webhook handler.
 * Mounted before `express.json()` so `req.body` stays a raw `Buffer` for exact HMAC verification.
 */
router.post(
  '/razorpay',
  express.raw({ type: 'application/json', limit: '2mb' }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const env = getEnvConfig();
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {}));

      const signature = req.header('x-razorpay-signature');
      const eventIdHeader = req.header('x-razorpay-event-id');

      const result = await processRazorpayWebhookEvent(prisma, {
        rawBody,
        signature,
        eventIdHeader,
        webhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
      });

      return res.status(200).json({ success: true, ...result });
    } catch (error) {
      return next(error);
    }
  }
);

export default router;

