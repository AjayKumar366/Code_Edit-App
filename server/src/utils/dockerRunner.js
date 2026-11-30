import {spawn} from "child_process";
import fs from "fs/promises";
import path from "path";
import os from "os";
import crypto from "crypto";

const LANGUAGE_CONFIG = {
    javascript: {
        image: "node:20-alpine",
        filename: "solution.js",
        cmd: "node solution.js < input.txt",
    },
    python: {
        image: "python:3.11-alpine",
        filename: "solution.py",
        cmd: "python solution.py < input.txt",
    },
    java: {
        image: "eclipse-temurin:20-jdk-alpine",
        filename: "Main.java",
        cmd: "javac Main.java && java Main < input.txt",
    },
    cpp: {
        image: "cpp-sandbox:alpine",
        filename: "solution.cpp",
        cmd: "g++ -O2 solution.cpp -o /tmp/solution && /tmp/solution < input.txt",
    },
};


export const runInSandbox = async ({language, sourceCode, stdin =""}) => {
    const config = LANGUAGE_CONFIG[language];
    if (!config) {
        throw new Error(`Unsupported language: ${language}`);
    }

    const jobDir = path.join(os.tmpdir(), `sandbox-${crypto.randomUUID()}`);
    await fs.mkdir(jobDir, {recursive: true});

    const startTime = process.hrtime.bigint();

    try {
      await fs.writeFile(path.join(jobDir, config.filename), sourceCode);
      await fs.writeFile(path.join(jobDir, "input.txt"), stdin);

      const dockerArgs = [
        "run",
        "--rm",
        "--network=none",
        "--memory=128m",
        "--cpus=0.5",
        "--pids-limit=64",
        "--read-only",
        "--tmpfs",
        "/tmp:rw,exec,nosuid,size=64m",
        "-v",`${jobDir}:/workspace:rw`,
        "-w",
        "/workspace",
        config.image,
        "sh",
        "-c",
        config.cmd,
      ];

      return await new Promise((resolve) => {
        const child = spawn("docker", dockerArgs);
        let stdout = "";
        let stderr = "";
        let timedOut = false;

        const timer = setTimeout(() => {
          timedOut = true;
          child.kill("SIGKILL");
        }, 5000);

        child.stdout.on("data", (data) => {
          if (stdout.length < 10000) stdout += data.toString();
        });

        child.stderr.on("data", (data) => {
          if (stderr.length < 10000) stderr += data.toString();
        });

        child.on("close", (exitCode) => {
          clearTimeout(timer);
          const endTime = process.hrtime.bigint();
          const elapsedSeconds = (Number(endTime - startTime) / 1e9).toFixed(3);

          if (timedOut) {
            return resolve({
              stdout,
              stderr: "Time Limit Exceeded (5.0s)",
              compileOutput: "",
              status: "Time Limit Exceeded",
              time: "5.000",
              memory: null,
            });
          }

          const isCompileError =
            exitCode !== 0 &&
            (language === "cpp" || language === "java") &&
            !stdout;

          resolve({
            stdout,
            stderr: isCompileError ? "" : stderr,
            compileOutput: isCompileError ? stderr : "",
            status:
              exitCode === 0
                ? "Accepted"
                : isCompileError
                  ? "Compilation Error"
                  : "Runtime Error",
            time: elapsedSeconds,
            memory: null,
          });
        });
      });
    } finally {
      await fs.rm(jobDir, { recursive: true, force: true });
    }
}