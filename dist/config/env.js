import dotenv from 'dotenv';
import 'dotenv/config';
dotenv.config();
const env = {
    PORT: Number(process.env.PORT) || 5000,
    NODE_ENV: process.env.NODE_ENV || 'development',
    DATABASE_URL: process.env.DATABASE_URL || '',
    BETTER_AUTH_URL: getEnv('BETTER_AUTH_URL'),
};
export default env;
function getEnv(key) {
    const value = process.env[key];
    if (!value) {
        throw new Error(`Missing required environment variable: ${key}`);
    }
    return value;
}
