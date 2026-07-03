import express from 'express';

/**
 * Preserves the raw request body as a Buffer for HMAC verification.
 * Must be applied before express.json() on webhook routes.
 */
export const rawJsonBody = express.raw({ type: 'application/json', limit: '1mb' });
