import mongoose from "mongoose";
import Execution from "../models/Execution.js";
import Code from "../models/code.js";
import {executionQueue, executionQueueEvents} from "../queues/executionQueue.js";

const SUPPORTED_LANGUAGES = ["javascript", "python", "java", "cpp"];
const MAX_CODE_BYTES = 500 * 1024;
const MAX_STDIN_BYTES = 100 * 1024;

const executeCode = async (req, res) => {
    try{
        const {codeId, language, sourceCode, stdin =""} = req.body;
        
        if(codeId) {
            if(!mongoose.Types.ObjectId.isValid(codeId)){
                return res.status(400).json({
                    message: "Invalid codeId Format"
                });
            }
            const code = await Code.findOne({
                _id: codeId,
                user: req.user._id,
            });

            if(!code) {
                return res.status(404).json({
                    message: "Code not found or you don't have permission to execute it",
                });
            }
        }

        if(!language || typeof sourceCode !== "string" || sourceCode.trim().length === 0) {
            return res.status(400).json({
                message: "Language and Source code is required"
            });
        }

        if(!SUPPORTED_LANGUAGES.includes(language)) {
            return res.status(400).json({
                message: "Unsupported programming language",
            });
        }

        if (Buffer.byteLength(sourceCode, "utf8") > MAX_CODE_BYTES) {
            return res.status(413).json({
                message: "Source code exceeds 50 KB limit",
            });
        }

        if (typeof stdin !== "string" || Buffer.byteLength(stdin, "utf8") > MAX_STDIN_BYTES) {
            return res.status(413).json({
                message: "Input (stdin) exceeds 10 KB limit",
            });
        }

        const job = await executionQueue.add(
            "run-code",
            {
                codeId,
                userId: req.user._id,
                language,
                sourceCode,
                stdin,
            },
            {
                removeOnComplete: 100,
                removeOnFail: 100,
            }
        );

        return res.status(202).json({
            jobId: job.id,
            status: "queued",
        })
    }
    catch(error){
        console.error("Code Execution submission error: ", 
            error.response?.data || error.message
        );

        return res.status(500).json({
            message:"Failed to submit code for execution",
        });
    }
};

const getExecutionHistory = async (req, res) => {
    try {
        const { codeId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(codeId)) {
            return res.status(400).json({ message: "Invalid codeId format" });
        }

        const code = await Code.findOne({
            _id: codeId,
            user: req.user._id,
        });

        if(!code) {
            return res.status(404).json({
                message: "Code not found or you don't have permission to view its execution history",
            });
        }

        const executions = await Execution.find({
            code: codeId,
            user: req.user._id,
        }).sort({ createdAt: -1 }).select("language sourceCode stdin status time memory stdout stderr compileOutput createdAt");

        return res.status(200).json(executions);
    }
    catch(error) {
        console.error("Get Execution History error: ", 
            error.response?.data || error.message
        );

        return res.status(500).json({
            message:"Failed to retrieve execution history",
        });
    }
};

const getExecutionStatus = async (req, res) => {
    try{
        const {jobId} = req.params;
        const job = await executionQueue.getJob(jobId);

        if(!job) {
            return res.status(404).json({
                message: "Execution job not found"
            });
        }

        if(job.data.userId.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: "Unauthorized"
            });
        }

        const state = await job.getState();
        if(state === "completed")  {
            return res.status(200).json({
                status: "completed",
                result: job.returnvalue,
            });
        }
        if(state === "failed") {
            return res.status(200).json({
                status: "failed",
                error: job.failedReason || "Execution failed",
            });
        }

        return res.status(200).json({
            message: "Failed to check execution status"
        });
    } catch(error) {
        console.error("Get Execution Status error:", error.message);
        return res.status(500).json({ message: "Failed to check execution status" });
    }
}

export {executeCode, getExecutionHistory, getExecutionStatus};