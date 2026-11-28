import { db } from "@/db";
import { records } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { ensureSeed, getUser } from "@/lib/civic";

export const dynamic = "force-dynamic";
const kinds = ["request", "appointment", "event", "directory", "opportunity", "discussion"];
const fields = ["title", "description", "category", "status", "ward", "location", "date", "time", "contact", "priority", "assignedTo", "authorName"] as const;
function clean(body: Record<string, unknown>) {
  const data: Record<string, string> = {};
  for (const field of fields) if (body[field] !== undefined) data[field] = String(body[field] ?? "").trim().slice(0, field === "description" ? 3000 : 300);
  return data;
}
export async function GET() {
  try {
    const user = await getUser();
    if (!user) return Response.json({ error: "Please sign in." }, { status: 401 });
    await ensureSeed();
    const items = await db.select().from(records).orderBy(desc(records.createdAt), desc(records.id));
    return Response.json({ records: items });
  } catch (error) { console.error(error); return Response.json({ error: "Unable to load records." }, { status: 500 }); }
}
export async function POST(request: Request) {
  try {
    const user = await getUser();
    if (!user) return Response.json({ error: "Please sign in." }, { status: 401 });
    const body = await request.json();
    if (!kinds.includes(body.kind) || !String(body.title || "").trim()) return Response.json({ error: "A type and title are required." }, { status: 400 });
    const data = clean(body);
    const [item] = await db.insert(records).values({ kind: body.kind, title: data.title, description: data.description || "", category: data.category || "General", status: data.status || "Open", ward: data.ward || user.ward, location: data.location || "", date: data.date || "", time: data.time || "", contact: data.contact || "", priority: data.priority || "Normal", assignedTo: data.assignedTo || "", authorName: data.authorName || user.name, createdBy: user.id }).returning();
    return Response.json({ record: item }, { status: 201 });
  } catch (error) { console.error(error); return Response.json({ error: "Unable to create record." }, { status: 500 }); }
}
export async function PATCH(request: Request) {
  try {
    const user = await getUser();
    if (!user) return Response.json({ error: "Please sign in." }, { status: 401 });
    const body = await request.json();
    const id = Number(body.id);
    const [existing] = await db.select().from(records).where(eq(records.id, id)).limit(1);
    if (!existing) return Response.json({ error: "Record not found." }, { status: 404 });
    if (user.role !== "staff" && existing.createdBy !== user.id) return Response.json({ error: "You can only edit your own records." }, { status: 403 });
    const data = clean(body);
    if (data.title === "") return Response.json({ error: "Title cannot be empty." }, { status: 400 });
    const [item] = await db.update(records).set({ ...data, updatedAt: new Date() }).where(eq(records.id, id)).returning();
    return Response.json({ record: item });
  } catch (error) { console.error(error); return Response.json({ error: "Unable to update record." }, { status: 500 }); }
}
export async function DELETE(request: Request) {
  try {
    const user = await getUser();
    if (!user) return Response.json({ error: "Please sign in." }, { status: 401 });
    const id = Number(new URL(request.url).searchParams.get("id"));
    const [existing] = await db.select().from(records).where(eq(records.id, id)).limit(1);
    if (!existing) return Response.json({ error: "Record not found." }, { status: 404 });
    if (user.role !== "staff" && existing.createdBy !== user.id) return Response.json({ error: "You can only delete your own records." }, { status: 403 });
    await db.delete(records).where(eq(records.id, id));
    return Response.json({ ok: true });
  } catch (error) { console.error(error); return Response.json({ error: "Unable to delete record." }, { status: 500 }); }
}
