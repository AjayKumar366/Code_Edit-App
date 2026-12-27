import "dotenv/config";
import dotenv from "dotenv";
import express from "express";
import mongoose from "mongoose";
import client from "prom-client";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import codeRoutes from "./routes/codeRoutes.js";
import executeRoutes from "./routes/executeRoutes.js"
import executionRoutes from "./routes/executionRoutes.js";
import {connection as redisConnection, executionQueue} from "./queues/executionQueue.js";
import aiRoutes from "./routes/aiRoutes.js";
import "./workers/aiAnalysisWorker.js";

client.collectDefaultMetrics({prefix: "code_editor_app_"});

const httpRequestDuration = new client.Histogram({
    name: "http_request_duration_seconds",
    help: "Duration of HTTP requests in seconds",
    labelNames: ["method", "route", "status_code"],
    buckets: [0.05, 0.1, 0.3, 0.5, 1, 2, 6],
});


dotenv.config();

const app = express();

app.use(cors({origin: process.env.CLIENT_URL, credentials: true}));
app.use(express.json());

app.use((req, res, next) => {
    const end = httpRequestDuration.startTimer();
    res.on("finish", () => {
        end({
            method: req.method,
            route: req.route?.path || req.path,
            status_code: res.statusCode,
        });
    });
    next();
});

app.use("/api/auth", authRoutes);
app.use("/api/codes", codeRoutes);
app.use("/api/execute", executeRoutes);
app.use("/api/execution", executionRoutes);
app.use("/api/analyze", aiRoutes);
app.get("/api/health", async (req, res) => {
    const mongoState = mongoose.connection.readyState === 1 ? "connected" : "disconnected";
    let redisState = "disconnected";
    try{
        const pong = await Promise.race([
            redisConnection.ping(),
            new Promise((_, reject) => setTimeout(() => reject(new Error("Redis ping timeout")), 1000))
        ]);

        if(pong === "PONG") redisState = "connected";
    } catch(err) {
        console.error("Redis health check failed:", err.message);
        redisState = "error";
    }

    const healthy = mongoState === "connected" && redisState === "connected";
    res.status(healthy ? 200 : 503).json({
        status: healthy ? "ok" : "degraded",
        uptime: process.uptime(),
        dependencies: {
            mongodb: mongoState,
            redis: redisState,
        },
    });
});

app.get("/metrics", async (req, res) => {
    res.set("Content-Type", client.register.contentType);
    res.end(await client.register.metrics());
});

const PORT = process.env.PORT || 3000;

// Connect to MongoDB and start server
const startServer = async () => {
    try {
        await connectDB();
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

if (process.env.NODE_ENV !== "test") {
    startServer();
}

export default app;