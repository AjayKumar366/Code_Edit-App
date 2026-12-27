import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

// Mock BullMQ queue before importing app
vi.mock("../src/queues/aiAnalysisQueue.js", () => ({
    aiAnalysisQueue: {
        add: vi.fn(),
        getJob: vi.fn(),
    },
}));

// Mock auth middleware to inject a test user
vi.mock("../src/middleware/authMiddleware.js", () => ({
    protect: (req, res, next) => {
        const auth = req.headers.authorization;
        if (!auth || !auth.startsWith("Bearer ")) {
            return res.status(401).json({ message: "Not authorized" });
        }
        try {
            const decoded = jwt.verify(auth.split(" ")[1], process.env.JWT_SECRET || "test-secret");
            req.user = { _id: decoded.id };
            next();
        } catch {
            return res.status(401).json({ message: "Token invalid" });
        }
    },
}));

// Prevent the worker from connecting to Redis during tests
vi.mock("../src/workers/aiAnalysisWorker.js", () => ({}));

import app from "../src/server.js";
import { aiAnalysisQueue } from "../src/queues/aiAnalysisQueue.js";

const TEST_USER_ID = "65f1a2b3c4d5e6f7a8b9c0d1";
const OTHER_USER_ID = "65f1a2b3c4d5e6f7a8b9c0d2";
const TOKEN = jwt.sign({ id: TEST_USER_ID }, process.env.JWT_SECRET || "test-secret");

describe("AI Analysis Routes (/api/analyze)", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("POST /api/analyze returns 401 without a token", async () => {
        const res = await request(app).post("/api/analyze").send({
            language: "python",
            code: "print(1)",
        });
        expect(res.status).toBe(401);
    });

    it("POST /api/analyze returns 400 for unsupported language", async () => {
        const res = await request(app)
            .post("/api/analyze")
            .set("Authorization", `Bearer ${TOKEN}`)
            .send({ language: "ruby", code: "puts 1" });

        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/unsupported/i);
    });

    it("POST /api/analyze returns 400 when code is missing", async () => {
        const res = await request(app)
            .post("/api/analyze")
            .set("Authorization", `Bearer ${TOKEN}`)
            .send({ language: "python", code: "   " });

        expect(res.status).toBe(400);
    });

    it("POST /api/analyze enqueues a job and returns 202", async () => {
        aiAnalysisQueue.add.mockResolvedValue({ id: "job-123" });

        const res = await request(app)
            .post("/api/analyze")
            .set("Authorization", `Bearer ${TOKEN}`)
            .send({
                language: "python",
                code: "arr = [1]\nprint(arr[5])",
                stderr: "IndexError: list index out of range",
                executionTimeMs: 10,
            });

        expect(res.status).toBe(202);
        expect(res.body).toEqual({ jobId: "job-123", status: "queued" });
        expect(aiAnalysisQueue.add).toHaveBeenCalledOnce();
    });

    it("GET /api/analyze/:jobId returns 404 if job does not exist", async () => {
        aiAnalysisQueue.getJob.mockResolvedValue(null);

        const res = await request(app)
            .get("/api/analyze/missing-id")
            .set("Authorization", `Bearer ${TOKEN}`);

        expect(res.status).toBe(404);
    });

    it("GET /api/analyze/:jobId returns 403 if job belongs to another user", async () => {
        aiAnalysisQueue.getJob.mockResolvedValue({
            data: { userId: OTHER_USER_ID },
            getState: vi.fn().mockResolvedValue("completed"),
        });

        const res = await request(app)
            .get("/api/analyze/job-999")
            .set("Authorization", `Bearer ${TOKEN}`);

        expect(res.status).toBe(403);
    });

    it("GET /api/analyze/:jobId returns completed result for job owner", async () => {
        const mockResult = {
            root_cause: "Out of bounds index",
            line_number: 2,
            fix_diff: "print(arr[0])",
            time_complexity: "O(1)",
            space_complexity: "O(1)",
            edge_cases_missed: ["Empty list"],
            cached: true,
        };

        aiAnalysisQueue.getJob.mockResolvedValue({
            data: { userId: TEST_USER_ID },
            getState: vi.fn().mockResolvedValue("completed"),
            returnvalue: mockResult,
        });

        const res = await request(app)
            .get("/api/analyze/job-123")
            .set("Authorization", `Bearer ${TOKEN}`);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ status: "completed", result: mockResult });
    });

    it("GET /api/analyze/:jobId returns 200 with failed status on job failure", async () => {
        aiAnalysisQueue.getJob.mockResolvedValue({
            data: { userId: TEST_USER_ID },
            getState: vi.fn().mockResolvedValue("failed"),
            failedReason: "Gemini API timeout",
        });

        const res = await request(app)
            .get("/api/analyze/job-123")
            .set("Authorization", `Bearer ${TOKEN}`);

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ status: "failed", error: "Gemini API timeout" });
    });
});