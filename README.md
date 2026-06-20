# Ellas

Ellas is a multilingual (ES/EN) Next.js app for publishing and reading women's testimonies, with Clerk authentication, Convex as backend/storage, and OpenAI-powered language processing.

## Requirements

- Node.js 20+
- npm
- A Convex deployment
- A Clerk app
- An OpenAI API key

## Environment setup

1. Copy `.env.example` to `.env.local`.
2. Fill all required values.

```bash
cp .env.example .env.local
```

Required variables:

- `NEXT_PUBLIC_CONVEX_URL`: Convex deployment URL (no trailing slash required).
- `OPENAI_API_KEY`: used by server routes to process testimonies.
- `SITE_URL`: canonical site URL used for metadata/sitemap/robots.
- `NEXT_PUBLIC_SITE_URL`: public site URL for client-generated links.
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`: Clerk publishable key.
- `CLERK_SECRET_KEY`: Clerk secret key.
- `NEXT_PUBLIC_CLERK_SIGN_IN_URL`: typically `/sign-in`.
- `NEXT_PUBLIC_CLERK_SIGN_UP_URL`: typically `/sign-up`.
- `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`: typically `/`.
- `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL`: typically `/`.

Optional:

- `NEXT_PUBLIC_CLARITY_PROJECT_ID`: enables Microsoft Clarity analytics script.

Important for social link previews:

- In production, set both `SITE_URL` and `NEXT_PUBLIC_SITE_URL` to your deployed HTTPS domain.
- If these values point to `localhost`, X/LinkedIn/other platforms will not be able to fetch preview cards.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Quality checks

```bash
npm run lint
```

## Main flows to validate manually

- Feed browsing/filtering/pagination
- Story submission (honor/tell, anonymous/non-anonymous, with/without photo)
- Story view/edit/delete (owner and non-owner behavior)
- Admin moderation (remove/restore)
- Locale switching (`es`/`en`)

## Voice Agent — Oral History Collector

Ellas preserves undocumented women's stories across Latin America. This module is the capture engine: an AI-guided oral history interview that turns spoken memories into a structured narrative ready to publish.

**Progressive context building** is the core mechanism. After each user response, OpenAI extracts names, places, themes, facts, and quotes into a growing `StoryContext`. The agent then generates the next best question based on what's missing — never repeating — until there's enough depth to write the story.

**Stack de IA:** VAPI orquesta la llamada, **ElevenLabs** sintetiza la voz del entrevistador, y **OpenAI** (`gpt-4o-mini` / `gpt-4o`) extrae contexto y escribe la narrativa final. ElevenLabs no ofrece API de razonamiento/texto para esas tareas — solo voz.

### Setup

1. Add voice agent variables to `.env.local` (see `.env.example`).
2. Install dependencies and run the app:

```bash
npm install
npm run dev
```

3. Open [http://localhost:3000/interview](http://localhost:3000/interview).

Required for the voice interview:

- `NEXT_PUBLIC_VAPI_PUBLIC_KEY` and `NEXT_PUBLIC_VAPI_ASSISTANT_ID`
- `OPENAI_API_KEY` (context extraction + narrative generation — reuses the main Ellas key)
- `ELEVENLABS_VOICE_ID` (warm female voice in the VAPI assistant)
- `NEXT_PUBLIC_BASE_URL` (webhook URL base, e.g. `http://localhost:3000`)

Optional:

- `NEXT_PUBLIC_CONVEX_URL` — saves generated stories to Convex. Without it, the demo falls back to `localStorage`.

### Connect VAPI

1. Create an assistant in the [VAPI dashboard](https://dashboard.vapi.ai) using the config exported from `lib/vapi.ts` (`buildAssistantConfig()`).
2. Add the custom tool `update_story_context` with server URL:
   - Local: use a tunnel (ngrok/cloudflared) pointing to `/api/vapi-webhook`
   - Production: `https://your-domain.com/api/vapi-webhook`
3. Set the assistant system prompt and ElevenLabs voice from `lib/vapi.ts`.
4. Copy the assistant ID to `NEXT_PUBLIC_VAPI_ASSISTANT_ID`.

### End-to-end flow

User speaks → VAPI transcribes → LLM calls `update_story_context` → webhook updates context with OpenAI → SSE pushes updates to `ProgressiveContext` → VAPI speaks the next question (ElevenLabs voice) → when ready, agent ends call → `/api/generate-narrative` writes the portrait → result at `/interview/[sessionId]/result`.
