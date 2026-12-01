import express from "express";
import { executeCode, getExecutionHistory} from "../controllers/executeController.js";
import { protect } from "../middleware/authMiddleware.js";
import { executeRateLimiter } from "../middleware/rateLimiter.js";

const router = express.Router();

router.post("/", protect, executeRateLimiter, executeCode);
router.get("/history/:codeId", protect, getExecutionHistory);

export default router;