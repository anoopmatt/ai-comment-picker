# ai-comment-picker

## Instagram connection (Graph API)

This project now includes a lightweight Node server that performs the Instagram OAuth handshake and requests comments from the Instagram Graph API.
You will need a Business/Creator Instagram account connected to a Facebook Page and an app configured in Meta for Developers.

### Setup

1. Copy `.env.example` to `.env` and fill in `IG_APP_ID`, `IG_APP_SECRET`, and `IG_REDIRECT_URI`.
2. Install dependencies:

```bash
npm install
```

3. Start the server:

```bash
npm start
```

4. Open `http://localhost:3000` and click **Connect Instagram** to authorize the app.
5. Paste the Media ID (from your Instagram Graph API tooling) and load comments.

The UI still supports rules and winner selection once comments are loaded.
