import {Queue, Worker, QueueEvents} from 'bullmq';
import IORedis from 'ioredis';
import { runInSandbox } from '../utils/dockerRunner.js';
import Execution from '../models/Execution.js';

const rawRedisUrl = process.env.REDIS_URL || "redis://redis:6379";
const redisUrl = rawRedisUrl.startsWith("redis://") || rawRedisUrl.startsWith("rediss://") ? rawRedisUrl : `redis://${rawRedisUrl}`;

export const connection = new IORedis(redisUrl,{
    maxRetriesPerRequest: null,
});

export const executionQueue = new Queue("code-execution", {connection});
export const executionQueueEvents = new QueueEvents("code-execution", {connection});

export const executionWorker = new Worker(
    "code-execution",
    async (job) => {
        const {codeId, userId, language, sourceCode, stdin} = job.data;

        const result = await runInSandbox({language, sourceCode, stdin});

        if(codeId) {
            await Execution.create({
                code: codeId,
                user: userId,
                language,
                sourceCode,
                stdin,
                stdout: result.stdout,
                stderr: result.stderr,
                compileOutput: result.compileOutput,
                status: result.status,
                time: result.time,
                memory: result.memory,
            });
        }
            
        return result;
    },
    {
        connection,
        concurrency: 5,
    }
);

executionWorker.on("failed", (job, err) => {
    console.error(`Job ${job?.id} failed with error: ${err.message}`);
});