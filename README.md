# Chat Streamer Backend

Standalone **Express + TypeScript** API server for [chat-streamer](../chat-streamer), handling SQLite/libSQL persistence, keyword filtering, and Google Gemini requests.

## Getting Started

```bash
npm install
npm run dev
```

The server starts on `http://localhost:4000` (configurable via `PORT` in `.env`).

## Environment Variables

Copy `.env.example` to `.env`:

```env
PORT=4000
FRONTEND_URL=http://localhost:3000
DATABASE_URL=file:dev.db
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.8-flash
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start dev server with hot reload (`tsx watch src/index.ts`) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run start` | Run compiled production server (`node dist/index.js`) |
| `npm run typecheck` | Run TypeScript type checking |

## API Endpoints

| Endpoint | Method | Description |
| --- | --- | --- |
| `/health` | `GET` | Health check |
| `/api/chat` | `POST` | Saves user message, checks keyword filters, calls Gemini with last 15 messages, saves & returns reply |
| `/api/chats` | `GET` | List all chat sessions (with message counts) |
| `/api/chats` | `POST` | Create a new chat session with welcome message |
| `/api/chats/:id` | `GET` | Fetch a single chat and its messages |
| `/api/chats/:id` | `PATCH` | Rename a chat session |
| `/api/chats/:id` | `DELETE` | Delete a chat session and its messages |
| `/api/messages?chatId=...` | `GET` | List messages for a chat |
| `/api/messages` | `POST` | Insert a message directly |
