import express from "express";
import pg from "pg";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_URL?.includes("render.com") ? { rejectUnauthorized: false } : undefined, max: 5 });
const root = path.dirname(fileURLToPath(import.meta.url));
app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(root, "public")));

const id = () => crypto.randomBytes(5).toString("hex");
const token = () => crypto.randomBytes(24).toString("hex");
const clean = (s, n=60) => String(s || "").trim().replace(/[<>]/g, "").slice(0,n);

async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS trees (
      id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, owner_token TEXT NOT NULL,
      name TEXT NOT NULL, decoration TEXT NOT NULL DEFAULT '🔴',
      visits INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS messages (
      id BIGSERIAL PRIMARY KEY, tree_id TEXT NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
      body TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS gifts (
      id BIGSERIAL PRIMARY KEY, tree_id TEXT NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
      gift TEXT NOT NULL, sender TEXT NOT NULL DEFAULT 'Anonim', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS quiz_scores (
      id BIGSERIAL PRIMARY KEY, tree_id TEXT NOT NULL REFERENCES trees(id) ON DELETE CASCADE,
      nickname TEXT NOT NULL, score INTEGER NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}
const owner = async (req,res,next) => {
  const slug = req.params.slug;
  const key = req.headers["x-owner-token"];
  const q = await pool.query("SELECT id FROM trees WHERE slug=$1 AND owner_token=$2", [slug,key]);
  if (!q.rowCount) return res.status(403).json({error:"Egasi ruxsati kerak."});
  req.treeId = q.rows[0].id; next();
};
const limits = new Map();
function rate(req,res,next) {
  const k = req.ip + ":" + req.path; const now=Date.now(); const v=limits.get(k)||{n:0,t:now};
  if(now-v.t>60000){v.n=0;v.t=now;} v.n++; limits.set(k,v);
  if(v.n>12) return res.status(429).json({error:"Juda ko‘p so‘rov. Bir oz kuting."});
  next();
}
app.get("/api/health", async (_req,res) => {
  try { await pool.query("SELECT 1"); res.json({ok:true,database:"connected"}); }
  catch { res.status(503).json({ok:false,database:"unavailable"}); }
});
app.post("/api/trees", rate, async (req,res) => {
  const name=clean(req.body.name,24);
  if(name.length<2) return res.status(400).json({error:"Ism kamida 2 ta belgidan iborat bo‘lsin."});
  const slug=id(), secret=token(), treeId=id();
  await pool.query("INSERT INTO trees(id,slug,owner_token,name) VALUES($1,$2,$3,$4)",[treeId,slug,secret,name]);
  res.status(201).json({slug,ownerToken:secret,name,url:"/t/"+slug});
});
app.patch("/api/trees/:slug", owner, async (req,res) => {
  const decoration=clean(req.body.decoration,8);
  if(!["🔴","🔵","🟡","💜","✨","🎀"].includes(decoration)) return res.status(400).json({error:"Bezak noto‘g‘ri."});
  await pool.query("UPDATE trees SET decoration=$1 WHERE id=$2",[decoration,req.treeId]);
  res.json({ok:true,decoration});
});
app.get("/api/trees/:slug", async (req,res) => {
  const q=await pool.query("UPDATE trees SET visits=visits+1 WHERE slug=$1 RETURNING id,slug,name,decoration,visits,created_at",( [req.params.slug] ));
  if(!q.rowCount) return res.status(404).json({error:"Archa topilmadi."});
  const t=q.rows[0];
  const counts=await pool.query("SELECT (SELECT COUNT(*) FROM messages WHERE tree_id=$1)::int AS messages,(SELECT COUNT(*) FROM gifts WHERE tree_id=$1)::int AS gifts",( [t.id] ));
  res.json({...t,...counts.rows[0]});
});
app.post("/api/trees/:slug/messages", rate, async (req,res) => {
  const body=clean(req.body.body,500);
  if(body.length<2) return res.status(400).json({error:"Xabar juda qisqa."});
  const q=await pool.query("SELECT id FROM trees WHERE slug=$1",[req.params.slug]);
  if(!q.rowCount) return res.status(404).json({error:"Archa topilmadi."});
  await pool.query("INSERT INTO messages(tree_id,body) VALUES($1,$2)",[q.rows[0].id,body]);
  res.status(201).json({ok:true});
});
app.get("/api/trees/:slug/messages", owner, async (req,res) => {
  const q=await pool.query("SELECT id,body,created_at FROM messages WHERE tree_id=$1 ORDER BY created_at DESC LIMIT 100",[req.treeId]);
  res.json(q.rows);
});
app.post("/api/trees/:slug/gifts", rate, async (req,res) => {
  const gift=clean(req.body.gift,20), sender=clean(req.body.sender,24)||"Anonim";
  if(!["🎁","🌹","⭐","❤️","🍫"].includes(gift)) return res.status(400).json({error:"Sovg‘a turi noto‘g‘ri."});
  const q=await pool.query("SELECT id FROM trees WHERE slug=$1",[req.params.slug]);
  if(!q.rowCount) return res.status(404).json({error:"Archa topilmadi."});
  await pool.query("INSERT INTO gifts(tree_id,gift,sender) VALUES($1,$2,$3)",[q.rows[0].id,gift,sender]);
  res.status(201).json({ok:true});
});
app.post("/api/trees/:slug/quiz", rate, async (req,res) => {
  const nickname=clean(req.body.nickname,24)||"Do‘st";
  const score=Math.max(0,Math.min(100,Number(req.body.score)||0));
  const q=await pool.query("SELECT id FROM trees WHERE slug=$1",[req.params.slug]);
  if(!q.rowCount) return res.status(404).json({error:"Archa topilmadi."});
  await pool.query("INSERT INTO quiz_scores(tree_id,nickname,score) VALUES($1,$2,$3)",[q.rows[0].id,nickname,score]);
  res.status(201).json({ok:true});
});
app.get("/api/trees/:slug/quiz", async (req,res) => {
  const q=await pool.query("SELECT nickname,score,created_at FROM quiz_scores WHERE tree_id=(SELECT id FROM trees WHERE slug=$1) ORDER BY score DESC,created_at DESC LIMIT 20",[req.params.slug]);
  res.json(q.rows);
});
app.get("/api/leaderboard", async (_req,res) => {
  const q=await pool.query("SELECT name,visits,(SELECT COUNT(*) FROM gifts g WHERE g.tree_id=t.id)::int AS gifts FROM trees t ORDER BY visits DESC,gifts DESC LIMIT 20");
  res.json(q.rows);
});
app.get("/t/:slug", (_req,res)=>res.sendFile(path.join(root,"public","index.html")));
app.get("*", (_req,res)=>res.sendFile(path.join(root,"public","index.html")));
const port=process.env.PORT||3000;
init().then(()=>app.listen(port,()=>console.log("ARCHA server online"))).catch(e=>{console.error("Database init failed",e.message);process.exit(1);});
