import Stripe from 'stripe';
import env from './env.js';

/**
 * Shared server-side Stripe client initialized with STRIPE_SECRET_KEY.
 */
export const stripe = new Stripe(env.STRIPE_SECRET_KEY);
