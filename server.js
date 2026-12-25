// IndexHub dashboard backend.
// One Express app: a tiny JSON "database" (data.json) plus the static site in /public.
//
// Auth: every call from the script or the website carries "Authorization: Bearer <token>".
// Whatever token shows up first "owns" that session; there's no password recovery or user
// accounts, so treat your token like a password and don't share it. This is a personal
// control panel, not a hardened multi-tenant service.
//
// Run: npm install && DASHBOARD_TOKENS=yourtoken1,yourtoken2 node server.js
// If DASHBOARD_TOKENS is unset, any token is accepted (fine for solo local testing only).

const express = require("express");
const fs = require("fs");
const path = require("path");

const DATA_FILE = path.join(__dirname, "data.json");
const PORT = process.env.PORT || 3000;
const ALLOWED_TOKENS = (process.env.DASHBOARD_TOKENS || "")
	.split(",")
	.map((t) => t.trim())
	.filter(Boolean);

function loadData() {
	try {
		return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
	} catch (err) {
		return { sessions: {} };
	}
}

function saveData(data) {
	// Not fully atomic under concurrent writers, which is fine for one person's own script + site.
	fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

let db = loadData();

function getSession(token) {
	if (!db.sessions[token]) {
		db.sessions[token] = {
			report: { toggles: {}, biomes: {}, rarest: null, startedAt: null, receivedAt: null },
			desired: {},
		};
	}
	return db.sessions[token];
}

function requireToken(req, res, next) {
	const header = req.header("Authorization") || "";
	const match = header.match(/^Bearer (.+)$/);
	const token = match && match[1];
	if (!token) {
		return res.status(401).json({ error: "missing bearer token" });
	}
	if (ALLOWED_TOKENS.length > 0 && !ALLOWED_TOKENS.includes(token)) {
		return res.status(403).json({ error: "token not allowed" });
	}
	req.token = token;
	next();
}

const app = express();
app.use(express.json({ limit: "256kb" }));
app.use(express.static(path.join(__dirname, "public")));

// The script calls this every Config.Dashboard.ReportSeconds. Body: { toggles, biomes, rarest, startedAt }.
// Responds with { toggles: <desired overrides> } so the script can apply anything the website changed.
app.post("/api/report", requireToken, (req, res) => {
	const body = req.body || {};
	const session = getSession(req.token);
	session.report = {
		toggles: typeof body.toggles === "object" && body.toggles ? body.toggles : {},
		biomes: typeof body.biomes === "object" && body.biomes ? body.biomes : {},
		rarest: body.rarest && typeof body.rarest === "object" ? body.rarest : null,
		lastBlock: body.lastBlock && typeof body.lastBlock === "object" ? body.lastBlock : null,
		startedAt: typeof body.startedAt === "number" ? body.startedAt : session.report.startedAt,
		receivedAt: Date.now(),
	};
	saveData(db);
	res.json({ toggles: session.desired });
});

// The website reads this to render the dashboard.
app.get("/api/state", requireToken, (req, res) => {
	const session = getSession(req.token);
	res.json(session);
});

// The website calls this when someone flips a switch. The next /api/report poll applies it.
app.post("/api/toggle", requireToken, (req, res) => {
	const { key, value } = req.body || {};
	if (typeof key !== "string" || typeof value !== "boolean") {
		return res.status(400).json({ error: "expected { key: string, value: boolean }" });
	}
	const session = getSession(req.token);
	session.desired[key] = value;
	saveData(db);
	res.json({ ok: true });
});

app.listen(PORT, () => {
	console.log(`IndexHub dashboard listening on :${PORT}`);
	if (ALLOWED_TOKENS.length === 0) {
		console.log("DASHBOARD_TOKENS is unset: any token will be accepted. Set it before going public.");
	}
});
