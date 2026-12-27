import {Queue} from  "bullmq";
import {connection as redisConnection} from "./executionQueue.js";

export const aiAnalysisQueue = new Queue("ai-analysis-queue", {
    connection: redisConnection,
    defaultJobOptions: {
        attempts: 3,
        backoff: {
            type: "exponential",
            delay: 2000, // 2s, 4s, 8s
        },
        removeOnComplete: { age: 3600, count: 500 },
        removeOnFail: { age: 86400 },
    },
});