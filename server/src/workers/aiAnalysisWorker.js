import crypto from "crypto";
import { Worker } from "bullmq";
import { GoogleGenAI } from "@google/genai";
import client from "prom-client";
import { connection as redisConnection } from "../queues/executionQueue.js";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// --- Prometheus Metrics ---
const aiCacheCounter = new client.Counter({
    name: "ai_analysis_cache_total",
    help: "Total AI analysis cache hits vs misses",
    labelNames: ["status"], // "hit" | "miss"
});

const aiDurationHistogram = new client.Histogram({
    name: "ai_inference_duration_seconds",
    help: "Duration of AI debugging inference calls",
    labelNames: ["language", "status"],
    buckets: [0.2, 0.5, 1, 2, 4, 8],
});

// --- Strict Output Schema ---
const DEBUG_SCHEMA = {
    type: "object",
    properties: {
        root_cause: { type: "string" },
        line_number: { type: "integer", nullable: true },
        fix_diff: { type: "string", description: "Minimal corrected snippet or unified diff" },
        time_complexity: { type: "string" },
        space_complexity: { type: "string" },
        edge_cases_missed: { type: "array", items: { type: "string" } },
    },
    required: [
        "root_cause",
        "line_number",
        "fix_diff",
        "time_complexity",
        "space_complexity",
        "edge_cases_missed",
    ],
    additionalProperties: false,
};

function truncateStderr(stderr = "") {
    const lines = stderr.split("\n");
    if (lines.length <= 50) return stderr;
    return [...lines.slice(0, 30), "... [truncated] ...", ...lines.slice(-20)].join("\n");
}

function buildCacheKey(language, code, stderr) {
    const hash = crypto
        .createHash("sha256")
        .update(`${language}:${code.trim()}:${stderr.trim()}`)
        .digest("hex");
    return `ai:debug:${hash}`;
}

export const aiAnalysisWorker = new Worker(
    "ai-analysis-queue",
    async (job) => {
        const { language, code, stderr = "", executionTimeMs } = job.data;
        const trimmedStderr = truncateStderr(stderr);
        const cacheKey = buildCacheKey(language, code, trimmedStderr);

        // 1. Check Redis cache first
        const cached = await redisConnection.get(cacheKey);
        if (cached) {
            aiCacheCounter.inc({ status: "hit" });
            return { ...JSON.parse(cached), cached: true };
        }

        aiCacheCounter.inc({ status: "miss" });

        // 2. Call Gemini with strict JSON schema
        const endTimer = aiDurationHistogram.startTimer({ language });
        try {
            const prompt = `Analyze this ${language} submission.
Execution time: ${executionTimeMs ?? "unknown"} ms

Code:
\`\`\`${language}
${code.slice(0, 6000)}
\`\`\`

Stderr / Output:
\`\`\`
${trimmedStderr}
\`\`\`

Identify the root cause if there is an error (or optimization opportunity if it passed), give the Big-O time/space complexity, a minimal fix diff, and any missed edge cases.`;

            const response = await ai.models.generateContent({
                model: "gemini-3.5-flash-lite",
                contents: prompt,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: DEBUG_SCHEMA,
                    temperature: 0.1,
                },
            });

            const result = JSON.parse(response.text);

            // 3. Cache result in Redis for 24 hours
            await redisConnection.setex(cacheKey, 86400, JSON.stringify(result));
            endTimer({ status: "success" });

            return { ...result, cached: false };
        } catch (err) {
            endTimer({ status: "error" });
            throw err; // Triggers BullMQ exponential backoff
        }
    },
    {
        connection: redisConnection,
        concurrency: 5,
    }
);