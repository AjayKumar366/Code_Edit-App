import rateLimit, {ipKeyGenerator} from "express-rate-limit";
import {RedisStore} from "rate-limit-redis";
import IORedis from "ioredis";

const redisClient = new IORedis(process.env.REDIS_URL || "redis://127.0.0.1:6379");

export const executeRateLimiter = rateLimit({
    windowMs: 60 * 1000, 
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user?._id?.toString() || ipKeyGenerator(req.ip),
    store: new RedisStore({
        sendCommand: (...args) => redisClient.call(...args),
    }),
    message: {
        message: "Rate limit exceeded. You can only execute code 10 times per minute.",
    },
});