import axios from "axios";
import Execution from "../models/Execution.js";
import Code from "../models/code.js";
import {executionQueue, executionQueueEvents} from "../queues/executionQueue.js";

const SUPPORTED_LANGUAGES = ["javascript", "python", "java", "cpp"];

const sleep = (ms) => {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

const executeCode = async (req, res) => {
    try{
        const {codeId, language, sourceCode, stdin =""} = req.body;
        
        if(codeId) {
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

        if(!language || !sourceCode) {
            return res.status(400).json({
                message: "Language and Source code is required"
            });
        }

        if(!SUPPORTED_LANGUAGES.includes(language)) {
            return res.status(400).json({
                message: "Unsupported programming language",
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

        const result = await job.waitUntilFinished(executionQueueEvents, 15000);

        return res.status(200).json(result);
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

export {executeCode, getExecutionHistory};