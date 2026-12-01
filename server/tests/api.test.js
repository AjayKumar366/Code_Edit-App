import {describe, it, expect} from "vitest";
import request from "supertest";
import app from "../src/server.js";

describe("API Health & Observability API", () => {
    it("GET /metrics should return Prometheus metrics", async () => {
        const res  = await request(app).get("/metrics");
        expect(res.status).toBe(200);
        expect(res.text).toContain("code_editor_");
    });

    it("GET /api/health should return structured dependency status", async () => {
        const res = await request(app).get("/api/health");
        expect([200, 503]).toContain(res.status);
        expect(res.body).toHaveProperty("status");
        expect(res.body).toHaveProperty("dependencies.mongodb");
        expect(res.body).toHaveProperty("dependencies.redis");
    });
});

describe("Execution Endpoint Security", () => {
    it("POST /api/execute should reject unauthenticated requests with 401", async () => {
        const res = await request(app)
            .post("/api/execute")
            .send({ language: "Python", sourceCode: "print('hi')" });
        expect(res.status).toBe(401);
    });
});