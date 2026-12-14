# For My Love AI

A burgundy multilingual AI agent interface with a Node.js backend and OpenAI Responses API.

## Run locally
1. Install Node.js 18+.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Add your OpenAI API key to `.env`.
5. Run `npm start` and open `http://localhost:3000`.

## Deploy the backend
Deploy this repository as a **Node.js web service** on a hosting provider such as Render:
- Build command: `npm install`
- Start command: `npm start`
- Add environment variable `OPENAI_API_KEY` in the hosting dashboard.
- Optional: set `OPENAI_MODEL` to a model available to your API project. Default: `gpt-5.4`.

Do not put API keys in GitHub, `.env.example`, or browser JavaScript. API usage is billed separately from ChatGPT subscriptions.

## GitHub Pages frontend
GitHub Pages can host the static interface, but it cannot run the Node.js API server. After deploying the backend:
1. Open `config.js`.
2. Set `window.FOR_MY_LOVE_API_URL` to the backend's public base URL (no trailing slash).
3. Commit the change and wait for GitHub Pages to redeploy.

The backend currently supports AI chat and hosted web search. File/image analysis, persistent memory, and real-world external actions still require additional integrations. The agent can research, plan, write, translate, explain, and generate code; it must not claim to have carried out external actions it cannot access.
