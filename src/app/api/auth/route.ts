import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { clearSession, ensureSeed, getUser, hashPassword, publicUser, setSession, verifyPassword } from "@/lib/civic";

export const dynamic = "force-dynamic";
export async function GET() {
  try { const user = await getUser(); return Response.json({ user: user ? publicUser(user) : null }); }
  catch { return Response.json({ user: null }); }
}
export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (body.action === "logout") { await clearSession(); return Response.json({ ok: true }); }
    await ensureSeed();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!email || !password) return Response.json({ error: "Email and password are required." }, { status: 400 });
    if (body.action === "register") {
      const name = String(body.name || "").trim();
      if (name.length < 2 || password.length < 8 || !/^\S+@\S+\.\S+$/.test(email)) return Response.json({ error: "Enter your name, a valid email, and a password of at least 8 characters." }, { status: 400 });
      const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (existing.length) return Response.json({ error: "An account with this email already exists." }, { status: 409 });
      const [user] = await db.insert(users).values({ name, email, passwordHash: hashPassword(password), ward: String(body.ward || "Ward 47").slice(0, 80) }).returning();
      await setSession(user.id);
      return Response.json({ user: publicUser(user) });
    }
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || !verifyPassword(password, user.passwordHash)) return Response.json({ error: "Incorrect email or password." }, { status: 401 });
    await setSession(user.id);
    return Response.json({ user: publicUser(user) });
  } catch (error) { console.error(error); return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 }); }
}
