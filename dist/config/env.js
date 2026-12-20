import dotenv from 'dotenv';
import 'dotenv/config';
dotenv.config();
const env = {
    PORT: Number(process.env.PORT) || 5000,
    NODE_ENV: process.env.NODE_ENV || 'development',
    DATABASE_URL: process.env.DATABASE_URL || '',
    BETTER_AUTH_URL: getEnv('BETTER_AUTH_URL'),
    STRIPE_SECRET_KEY: getEnv('STRIPE_SECRET_KEY'),
    STRIPE_WEBHOOK_SECRET: getEnv('STRIPE_WEBHOOK_SECRET'),
    CLIENT_URL: (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/+$/, ''),
};
export default env;
function getEnv(key) {
    const value = process.env[key];
    if (!value) {
        throw new Error(`Missing required environment variable: ${key}`);
    }
    return value;
}
