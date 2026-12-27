# DocuMind AI

**Document Intelligence & Cited Q&A Workspace**

DocuMind AI is a customized evolution of **SmartDocs – AI Powered Document Q&A System**. Upload text-based PDFs, extract and chunk their content with Apache PDFBox, retrieve the most relevant passages using lexical similarity, and ask grounded questions with source citations.

Built with **Java 21 / Spring Boot 3.2.5** (backend), **React 18 + Vite 5** (frontend), **Apache PDFBox**, **Google Gemini API**, **react-markdown**, **Lucide icons**, and a **file-backed H2** or **MySQL** database. The workspace includes a light/dark design system with persistent theme and optional Newsreader serif headings.

---

## Features

- Professional document-intelligence dashboard, document library, PDF reader, integrated AI assistant, search/recent, and settings screens
- Light and dark themes with localStorage persistence, Inter/Newsreader typography, Lucide icons, responsive sidebar, accessible focus states
- PDF upload with validation (extension + `%PDF` magic header) and cross-platform storage
- Text extraction using Apache PDFBox (text-based PDFs only), page-aware 500-character chunking and word-frequency vector indexing
- In-app PDF reader backed by a real read-only PDF endpoint (`GET /api/docs/{id}/file`): page navigation, zoom, browser find-in-PDF, download, collapsible assistant, and citation-to-page navigation
- Ranked retrieval via cosine similarity with **top-3 source citations** (chunk number, PDF page, score, excerpt)
- AI answer generation with Google Gemini when `GEMINI_API_KEY` is configured, rendered as safe Markdown components (headings, bold, italic, lists, paragraphs)
- Honest extractive-excerpt fallback when no API key or empty Gemini response (clearly labeled in the UI and API)
- Document metadata persistence in H2 (default) or MySQL
- **Authentication & private documents:** BCrypt password hashing, opaque 7-day bearer tokens, revocable logout, and per-user document ownership (all document APIs require authentication)

---

## How It Works

1. User uploads a PDF via the dashboard or `POST /api/docs/upload`
2. `PdfUtil` extracts text; `TextChunker` splits it into 500-character chunks
3. `EmbeddingUtil` builds word-frequency vectors for each chunk (stop words removed)
4. `POST /api/docs/ask` scores every chunk against the question using cosine similarity
5. Top 3 chunks are returned as citations and passed as context to Gemini
6. `GeminiService` calls the Gemini `generateContent` REST API using `GEMINI_API_KEY`

Retrieval is lexical (TF/cosine), not semantic embedding-based.

---

## Project Structure

```
documind-ai/
├── backend/documind-ai/          # Spring Boot 3.2.5, Java 21
│   ├── pom.xml
│   └── src/main/java/com/documind/ai/
│       ├── controller/           # DocumentController, UserController
│       ├── dto/                  # AskRequest, AskResponse, Citation, AuthRequest, AuthResponse
│       ├── entity/               # Document, User, AuthToken
│       ├── repository/           # DocumentRepository, UserRepository, AuthTokenRepository
│       ├── service/              # DocumentService, AuthService, GeminiService
│       └── util/                 # PdfUtil, TextChunker, EmbeddingUtil
│   └── src/main/resources/application.properties  # safe defaults, no secrets
├── frontend/                     # React 18 + Vite 5 + Axios
│   ├── index.html
│   ├── vite.config.js
│   └── src/                      # App.jsx, api.js, context/, components/, styles/
├── scripts/build.sh              # Builds frontend into backend static resources
├── Dockerfile                    # Single-container deployment (unverified locally)
├── render.yaml                   # Render Blueprint (unverified locally)
└── screenshots/                  # Original SmartDocs screenshots
```

---

## Run Locally

Prerequisites: **Java 21+**, **Maven 3.9+**, **Node.js 18+**. No MySQL is required for the default H2 setup.

### Backend

```bash
cd backend/documind-ai
mvn spring-boot:run
```

Starts on `http://localhost:8080`. On first run it creates `./data/documind.mv.db` and `./uploads/`.

### Frontend (development)

```bash
cd frontend
npm install
npm run dev
```

Starts on `http://localhost:5173` and proxies `/api` to `http://localhost:8080`.

### Single-port production build

```bash
./scripts/build.sh
java -jar backend/documind-ai/target/documind-ai-1.0.0.jar
```

The React bundle is copied into `backend/documind-ai/src/main/resources/static/`, so the UI and API are served together on `http://localhost:8080`.

### Tests

```bash
cd backend/documind-ai
mvn test
```

Automated tests cover PDF extraction, chunking, cosine-similarity ranking, BCrypt hashing, token auth, cross-user isolation, upload → ask → citations, file streaming, logout revocation, and invalid-file rejection.

---

## Configuration (environment variables)

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | empty | Enables Gemini-generated answers; without it the API returns labeled extractive excerpts |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model name (falls back to `gemini-3.5-flash-lite` on 404/503) |
| `PORT` | `8080` | Backend HTTP port |
| `DATABASE_URL` | `jdbc:h2:file:./data/documind;AUTO_SERVER=TRUE` | JDBC URL; set to a MySQL URL to use MySQL |
| `DB_USERNAME` / `DB_PASSWORD` | `sa` / empty | Database credentials |
| `UPLOAD_DIR` | `./uploads` | Directory for stored PDFs |
| `MAX_UPLOAD_SIZE` | `25MB` | Max PDF upload size |
| `CHUNK_SIZE` | `500` | Characters per chunk |
| `TOP_CHUNKS` | `3` | Number of cited context chunks |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:3000` | Comma-separated CORS origins |
| `VITE_API_BASE_URL` | empty | Frontend API base URL (leave empty for Vite proxy or single-port serving) |

Never commit `.env` files or real credentials. `application.properties` contains only placeholders and safe defaults.

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/docs/health` | Public service status and Gemini configuration flag (no document/user data) |
| `POST` | `/api/docs/upload` | Auth required; upload PDF (`multipart/form-data`, field `file`) |
| `GET` | `/api/docs/{id}/file` | Auth + owner required; stream stored PDF inline or `?download=true` as attachment |
| `POST` | `/api/docs/ask` | Auth + owner required; JSON `{"question":"...","documentId":1}` or query param `?question=...` |
| `GET` | `/api/docs` | Auth required; list only the caller's documents |
| `GET` | `/api/docs/{id}` | Auth + owner required; get document metadata |
| `DELETE` | `/api/docs/{id}` | Auth + owner required; delete document record, index, and file |
| `POST` | `/api/users/signup` | Register user (BCrypt hash), returns bearer token |
| `POST` | `/api/users/login` | Verify password with BCrypt, returns bearer token |
| `POST` | `/api/users/logout` | Auth required; revokes the presented token |

All authenticated endpoints expect `Authorization: Bearer <token>`. The frontend stores the token in `sessionStorage` and sends it via an Axios request interceptor; PDFs are fetched as blob URLs so the token never appears in iframe or download URLs.

Example response from `/api/docs/ask`:

```json
{
  "answer": "...",
  "mode": "gemini",
  "documentId": 1,
  "fileName": "report.pdf",
  "citations": [
    {"documentId": 1, "fileName": "report.pdf", "chunkIndex": 0, "score": 0.136, "excerpt": "..."}
  ]
}
```

---

## Security Audit & Remaining Limitations

**Implemented**
- Passwords hashed with BCrypt (`spring-security-crypto`); plaintext `UserService` removed.
- Opaque 256-bit bearer tokens stored in `auth_tokens`, 7-day expiry, revocable via `/api/users/logout`.
- Every document endpoint requires authentication and enforces `owner_id` ownership; other users' documents return 404 (no existence leak). Legacy pre-auth rows with `owner_id = NULL` are inaccessible to everyone.
- `/api/docs/health` exposes only status and whether Gemini is configured — no document counts or user data.
- Gemini key is environment-only (`GEMINI_API_KEY` via `application.properties` placeholder); no keys or `.env` files in the repo; keys are never logged.
- Upload validation: `.pdf` extension, `%PDF` magic header, 25 MB multipart limit, filename sanitization, UUID-prefixed stored name, and `startsWith(uploadRoot)` confinement on both save and read/delete.
- PDF responses use `Cache-Control: no-store`; frontend loads PDFs via authenticated blob URLs so tokens are never placed in URLs.
- Docker image runs as non-root user `documind`.

**Remaining limitations (honest)**
- No email verification, password reset, rate limiting / brute-force protection, or account lockout on signup/login.
- Session tokens live in browser `sessionStorage` (XSS-exposed if untrusted scripts are added) and are not rotated; no CSRF risk because auth uses Bearer headers, not cookies.
- TLS termination depends on the hosting platform (Render provides HTTPS by default); local HTTP sends tokens in cleartext.
- `spring.jpa.hibernate.ddl-auto=update` is convenient for a first deployment but is not a formal migration strategy (no Flyway/Liquibase).
- Shared in-memory chunk index is per JVM instance; multi-instance deployments need a shared cache/vector store.
- No audit logging of document access or admin tooling.
- Retrieval is lexical cosine similarity (not semantic embeddings); no OCR for scanned/image-only PDFs.
- PDF reader uses the browser's native viewer via blob URLs (page navigation, zoom, find, download, citation page jump); no PDF.js renderer or page thumbnails.
- `Dockerfile` and `render.yaml` are deployment scaffolding and were **not** built/verified locally because no Docker daemon was available on the build machine.

## Deploy to Render

1. **Persistent storage:** `render.yaml` attaches a 1 GB persistent disk at `/opt/render/project/data` and points `UPLOAD_DIR` and H2 `DATABASE_URL` there. Render's free web-service tier has **no persistent disks** — use a paid plan (Starter + disk) or provide an external MySQL database via `DATABASE_URL`, `DB_USERNAME`, `DB_PASSWORD` (MySQL driver is included). Without persistent storage, users and uploaded PDFs are lost on every restart.
2. Set `GEMINI_API_KEY` in the Render dashboard (never in Git).
3. Set `ALLOWED_ORIGINS` to the deployed frontend origin if serving the frontend separately; the default single-container build serves UI and API on the same origin, so CORS is not needed.
4. Health check path: `/api/docs/health` (public, returns `{"status":"ok",...}`).
5. After deploying, verify `GET /api/docs/health`, sign up a test user, upload a PDF, ask a question, and confirm a second user cannot access the first user's document.

### Exact GitHub push commands (run only when ready)

```bash
cd ~/Downloads/smartdocs-main
git init
git add .
git commit -m "DocuMind AI: secure document workspace with BCrypt auth and private documents"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

`.gitignore` excludes `.env*`, `data/`, `uploads/`, `node_modules/`, `target/`, and `frontend/dist/`. Verify `git status` shows no secrets or generated data before committing.

### Exact Render steps

1. In Render Dashboard → **New + → Blueprint** → connect the GitHub repo above → select branch `main`. Render reads `render.yaml` and creates web service `documind-ai` with a 1 GB disk.
2. In the service's **Environment** tab, add `GEMINI_API_KEY` (sync: false in `render.yaml`, so set it manually). Optionally set `GEMINI_MODEL` (default `gemini-3.5-flash-lite`).
3. Confirm **Disk** `/opt/render/project/data` is attached (paid plan); otherwise switch to an external MySQL via `DATABASE_URL` and a persistent upload volume.
4. Deploy. Render builds `Dockerfile` (Node stage → Maven stage → JRE stage) and starts `java -jar /app/app.jar` on `$PORT`.
5. Verify `https://<service>.onrender.com/api/docs/health` returns `{"status":"ok","service":"DocuMind AI","geminiConfigured":true}`, then test signup → upload → ask → logout and cross-user isolation.
6. On future code changes: `git add -A && git commit -m "..." && git push origin main` triggers automatic redeploy.

---

## Attribution

Based on **SmartDocs – AI Powered Document Q&A System** by **Aditya Sahu**
([LinkedIn](https://linkedin.com/in/aditya-sahu1444), [GitHub](https://github.com/adityasahu0412)).
The original repository did not include a `LICENSE` file; no license has been added or removed. Original screenshots in `screenshots/` are retained.
