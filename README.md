# Thin-File Reliability Index

A NestJS service that syncs a user's bank transactions from the Banking API and computes an
explainable Reliability Index (0–100). The assignment is in [challenge.md](challenge.md).

## Setup and run

Requires Node.js 22.

```bash
npm ci
cp .env.example .env          # fill in the values; the Banking API URL is in challenge.md
npm run start:dev             # http://localhost:3000
```
