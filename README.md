# CodeEdit – Online Code Editor & Execution Platform

A full-stack, browser-based code editor that allows developers to write, manage, save, and execute programs in multiple programming languages.

Built with React, Node.js, MongoDB, Docker, Redis, and AWS, the application features asynchronous code execution, isolated execution environments, authentication, execution history, and application monitoring.

## Features

### Core Application
- **User Authentication:** Secure registration and login using JWT and bcrypt password hashing.
- **Online Code Editor:** Interactive CodeMirror editor with syntax highlighting.
- **Multi-language Support:** Write and execute JavaScript, Python, Java, and C++.
- **Code Management:** Create, save, edit, delete, and manage programs.
- **Execution History:** View previous executions, including source code, input, output, errors, and execution status.
- **Custom Input:** Provide standard input (stdin) to programs.
- **Editor Customization:** Dark/light themes and adjustable font size.
- **Dashboard:** Search and filter saved programs by programming language.

### Code Execution & Backend
- **Docker-based Execution:** Execute programs inside isolated Docker containers.
- **Asynchronous Processing:** BullMQ and Redis handle code execution jobs.
- **Execution Limits:** CPU, memory, process, and execution-time restrictions.
- **Network Isolation:** Disable network access inside execution containers.
- **Rate Limiting:** Limit code execution requests to protect backend resources.
- **Resource Tracking:** Capture execution time and execution status.

### DevOps & Infrastructure
- **Containerization:** Dockerfiles for frontend and backend.
- **Docker Compose:** Run the application and its supporting services together.
- **CI/CD:** GitHub Actions workflow for automated API tests and Docker build validation.
- **Cloud Infrastructure:** AWS EC2 provisioning using Terraform.
- **Reverse Proxy:** Caddy for HTTP/HTTPS routing.
- **Monitoring:** Prometheus metrics collection and Grafana dashboard integration.
- **Health Checks:** Monitor MongoDB and Redis connectivity.

## Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React 19, Vite, JavaScript |
| Code Editor | CodeMirror 6 |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| Job Queue | BullMQ |
| Queue Storage | Redis |
| Code Execution | Docker |
| HTTP Client | Axios |
| Testing | Vitest, Supertest |
| Containerization | Docker, Docker Compose |
| CI/CD | GitHub Actions |
| Infrastructure as Code | Terraform |
| Cloud | AWS EC2 |
| Monitoring | Prometheus, Grafana |
| Reverse Proxy | Caddy |

## System Architecture

The application follows a client-server architecture with asynchronous code execution.

### Application Flow

1. Users interact with the React frontend.
2. The frontend communicates with the Express backend through REST APIs.
3. The backend handles authentication and code management using MongoDB.
4. When a user executes code, the backend validates the request and adds an execution job to BullMQ.
5. Redis manages the execution queue.
6. A BullMQ worker retrieves the job and executes the program inside an isolated Docker container.
7. Execution results are stored in MongoDB when associated with a saved program.
8. Results are returned to the frontend and displayed in the output panel.

### Infrastructure & Monitoring

- Docker Compose orchestrates the frontend, backend, MongoDB, Redis, Prometheus, Grafana, and Caddy services.
- Caddy acts as the reverse proxy and handles HTTPS configuration.
- Prometheus collects backend application metrics.
- Grafana provides a monitoring interface.
- Terraform provisions the AWS EC2 infrastructure.
- GitHub Actions automates testing, Docker build validation, and deployment through SSH.

## Project Structure

```text
Code_Editor-App/
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── editor/
│   │   │   └── ProtectedRoutes.jsx
│   │   ├── context/
│   │   ├── pages/
│   │   └── services/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── queues/
│   │   ├── routes/
│   │   ├── utils/
│   │   └── server.js
│   ├── tests/
│   ├── Dockerfile
│   ├── sandbox-cpp.Dockerfile
│   └── package.json
│
├── infra/
│   └── main.tf
│
├── Caddyfile
├── docker-compose.yml
├── prometheus.yml
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 20+
- Docker and Docker Compose
- Git
- MongoDB (for local development)
- Redis (for local development)

### 1. Clone the repository

```bash
git clone https://github.com/AjayKumar366/Code_Edit-App.git
cd Code_Edit-App
```

### 2. Configure environment variables

Create the required environment files using the provided examples.

Backend (`server/.env`):

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_secret
CLIENT_URL=http://localhost:5173
REDIS_URL=redis://localhost:6379
```

Frontend (`client/.env`):

```env
VITE_API_URL=http://localhost:5000/api
```

### 3. Install dependencies

Backend:

```bash
cd server
npm install
```

Frontend:

```bash
cd ../client
npm install
```

### 4. Run the application locally

Start the backend:

```bash
cd server
npm run dev
```

Start the frontend in another terminal:

```bash
cd client
npm run dev
```

Open the local Vite URL in your browser.

## Running with Docker

The application can also be deployed using Docker Compose.

### 1. Configure environment variables

Configure the backend and Grafana environment variables required by `docker-compose.yml`.

### 2. Build the C++ sandbox image

```bash
docker build -f server/sandbox-cpp.Dockerfile -t cpp-sandbox:alpine server
```

### 3. Build and start services

```bash
docker compose up -d --build
```

### 4. Check running containers

```bash
docker compose ps
```

### 5. View application logs

```bash
docker compose logs -f
```

### 6. Stop the application

```bash
docker compose down
```

## Testing

The backend API is tested using Vitest and Supertest.

Run backend tests:

```bash
cd server
npm test
```

The current automated tests cover:
- Application metrics endpoint.
- API health endpoint.
- Authentication protection for code execution.

## CI/CD Pipeline

GitHub Actions automates the application validation and deployment process.

The pipeline includes:

1. **API Testing:** Installs backend dependencies and runs automated tests.
2. **Docker Build Validation:** Builds the application services using Docker Compose.
3. **Deployment:** Deploys the application to AWS EC2 through SSH when changes are pushed to the main branch after successful validation.

Required GitHub Actions secrets:

| Secret | Purpose |
|---|---|
| `EC2_HOST` | AWS EC2 public IP or hostname |
| `EC2_USER` | EC2 SSH username |
| `EC2_SSH_KEY` | SSH private key |

## Monitoring & Observability

The application integrates Prometheus and Grafana for monitoring.

**Prometheus**
- Collects backend application metrics.
- Scrapes metrics from the `/metrics` endpoint.
- Tracks HTTP request duration and application runtime metrics.

**Grafana**
- Provides a monitoring interface.
- Uses Prometheus as its data source.

**Health Endpoint**

```http
GET /api/health
```

Returns application health information, including MongoDB and Redis connectivity.

**Metrics Endpoint**

```http
GET /metrics
```

Exposes application metrics in Prometheus format.

## AWS Infrastructure

Terraform is used to provision the cloud infrastructure.

Current infrastructure configuration includes:
- AWS EC2 instance.
- Ubuntu 24.04 AMI.
- Security group configuration.
- SSH key pair.
- Docker installation through EC2 user data.
- AWS Mumbai region (`ap-south-1`).

## Security Considerations

- JWT-based authentication for protected API endpoints.
- Password hashing using bcrypt.
- Execution rate limiting.
- Isolated Docker containers for running user-submitted programs.
- Disabled network access within execution containers.
- Container CPU, memory, process, and execution-time restrictions.
- Environment-based configuration for application secrets.

**Note:** Running arbitrary user code requires additional production hardening. Docker isolation alone should not be considered a complete security boundary.

## Future Improvements

-  AI-powered code review and suggestions.
-  Additional programming language support.
-  WebSocket-based real-time execution updates.
-  Improved monitoring dashboards and alerting.
-  Frontend automated testing.
-  Enhanced execution analytics.

## Author

**Ajay Kumar Kosuru**

- GitHub: [AjayKumar366](https://github.com/AjayKumar366)
- LinkedIn: [Ajay Kumar Kosuru](https://www.linkedin.com/in/ajay-kumar-kosuru-88862b232/)

---

Built to explore full-stack development, asynchronous job processing, containerized code execution, cloud infrastructure, CI/CD automation, and application observability.
