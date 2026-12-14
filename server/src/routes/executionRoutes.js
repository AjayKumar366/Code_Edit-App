import express from "express";

import  {getExecutionHistory, getExecutionStatus } from "../controllers/executeController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get(
    "/code/:codeId",
    protect,
    getExecutionHistory
);

router.get(
    "/status/:jobId",
    protect,
    getExecutionStatus
);

export default router;