import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
const port = process.env.PORT || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CLIENT_ID = process.env.IG_APP_ID;
const CLIENT_SECRET = process.env.IG_APP_SECRET;
const REDIRECT_URI = process.env.IG_REDIRECT_URI || "http://localhost:3000/auth/instagram/callback";
const GRAPH_BASE = "https://graph.facebook.com/v19.0";

let accessToken = null;
let username = "@instagram.user";

app.use(express.static(__dirname));

app.get("/auth/instagram", (req, res) => {
  if (!CLIENT_ID) {
    return res.status(500).send("IG_APP_ID is not configured on the server.");
  }

  const authUrl = `https://www.facebook.com/v19.0/dialog/oauth?client_id=${CLIENT_ID}` +
    `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
    `&scope=instagram_basic,instagram_manage_comments,pages_show_list`;

  return res.redirect(authUrl);
});

app.get("/auth/instagram/callback", async (req, res) => {
  const { code } = req.query;
  if (!code) {
    return res.status(400).send("Missing OAuth code from Instagram.");
  }

  if (!CLIENT_ID || !CLIENT_SECRET) {
    return res.status(500).send("IG_APP_ID or IG_APP_SECRET is not configured.");
  }

  try {
    const tokenResponse = await fetch(`${GRAPH_BASE}/oauth/access_token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        grant_type: "authorization_code",
        redirect_uri: REDIRECT_URI,
        code: String(code)
      })
    });

    if (!tokenResponse.ok) {
      const errorText = await tokenResponse.text();
      return res.status(500).send(`Token exchange failed: ${errorText}`);
    }

    const tokenData = await tokenResponse.json();
    accessToken = tokenData.access_token;

    const profileResponse = await fetch(`${GRAPH_BASE}/me?fields=id,name&access_token=${accessToken}`);
    if (profileResponse.ok) {
      const profile = await profileResponse.json();
      username = profile.name || "@instagram.user";
    }

    return res.redirect("/");
  } catch (error) {
    return res.status(500).send(`OAuth error: ${error.message}`);
  }
});

app.get("/api/auth/status", (_req, res) => {
  return res.json({ connected: Boolean(accessToken), username });
});

app.get("/api/comments", async (req, res) => {
  if (!accessToken) {
    return res.status(401).json({ error: "Not connected to Instagram." });
  }

  const mediaId = req.query.mediaId;
  const postUrl = req.query.postUrl;

  if (!mediaId && !postUrl) {
    return res.status(400).json({ error: "Provide a Media ID or Post URL." });
  }

  if (!mediaId) {
    return res.status(400).json({ error: "Media ID required to fetch comments." });
  }

  try {
    const commentResponse = await fetch(
      `${GRAPH_BASE}/${mediaId}/comments?fields=id,username,text,timestamp&access_token=${accessToken}`
    );

    if (!commentResponse.ok) {
      const errorText = await commentResponse.text();
      return res.status(500).json({ error: `Comment fetch failed: ${errorText}` });
    }

    const data = await commentResponse.json();
    const comments = (data.data || []).map((comment) => ({
      user: `@${comment.username}`,
      comment: comment.text,
      tags: comment.text.match(/@\w+/g) || [],
      follows: []
    }));

    return res.json({ comments });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
