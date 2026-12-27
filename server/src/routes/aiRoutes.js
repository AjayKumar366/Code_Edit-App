import express from "express";
import { aiAnalysisQueue } from "../queues/aiAnalysisQueue.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

const SUPPORTED_LANGUAGES = ["javascript", "python", "java", "cpp"];

router.post("/", protect, async (req, res) => {
    try {
        const { language, code, stderr = "", executionTimeMs = null } = req.body;

        if (!language || !SUPPORTED_LANGUAGES.includes(language)) {
            return res.status(400).json({ message: "Unsupported or missing language" });
        }
        if (typeof code !== "string" || !code.trim()) {
            return res.status(400).json({ message: "Code is required" });
        }

        const job = await aiAnalysisQueue.add("analyze-submission", {
            userId: req.user._id,
            language,
            code,
            stderr,
            executionTimeMs,
        });

        return res.status(202).json({
            jobId: job.id,
            status: "queued",
        });
    } catch (error) {
        console.error("AI analysis enqueue error:", error.message);
        return res.status(500).json({ message: "Failed to queue AI analysis" });
    }
});

router.get("/:jobId", protect, async (req, res) => {
    try {
        const job = await aiAnalysisQueue.getJob(req.params.jobId);
        if (!job) {
            return res.status(404).json({ message: "Analysis job not found" });
        }

        if (job.data.userId.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: "Unauthorized" });
        }

        const state = await job.getState();

        if (state === "completed") {
            return res.status(200).json({ status: "completed", result: job.returnvalue });
        }
        if (state === "failed") {
            return res.status(200).json({ status: "failed", error: job.failedReason || "Analysis failed" });
        }

        return res.status(200).json({ status: state });
    } catch (error) {
        console.error("AI analysis status error:", error.message);
        return res.status(500).json({ message: "Failed to check analysis status" });
    }
});

export default router;