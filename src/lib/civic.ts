import { db } from "@/db";
import { records, users, type User } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const COOKIE = "wardconnect_session";
const secret = process.env.AUTH_SECRET || process.env.DATABASE_URL || "local-development-only";

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, hash: string) {
  try {
    const [salt, stored] = hash.split(":");
    const actual = scryptSync(password, salt, 64);
    return timingSafeEqual(actual, Buffer.from(stored, "hex"));
  } catch { return false; }
}

export function publicUser(user: User) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, ward: user.ward };
}

function sign(value: string) { return createHmac("sha256", secret).update(value).digest("hex"); }
export async function setSession(userId: number) {
  const value = `${userId}.${Date.now() + 30 * 24 * 60 * 60 * 1000}`;
  (await cookies()).set(COOKIE, `${value}.${sign(value)}`, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 30 * 24 * 60 * 60 });
}
export async function clearSession() { (await cookies()).delete(COOKIE); }
export async function getUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [id, expiry, signature] = token.split(".");
  const value = `${id}.${expiry}`;
  if (!id || !expiry || !signature || Number(expiry) < Date.now()) return null;
  const expected = Buffer.from(sign(value), "hex");
  const received = Buffer.from(signature, "hex");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  const [user] = await db.select().from(users).where(eq(users.id, Number(id))).limit(1);
  return user || null;
}

const demoRecords = [
  { kind:"request", title:"Food parcel delivery for Mrs. Mokoena", description:"Elderly resident requires monthly food parcel delivery and a welfare check at home.", category:"Food support", status:"In progress", ward:"Ward 47", location:"Dobsonville Extension 2", priority:"High", assignedTo:"Thandi Maseko", authorName:"Nomsa Mokoena" },
  { kind:"request", title:"SASSA grant application assistance", description:"Help with older persons grant documents and a home-based application appointment.", category:"SASSA services", status:"Pending", ward:"Ward 47", location:"Dobsonville", priority:"High", assignedTo:"Lebo Nkosi", authorName:"Sipho Dlamini" },
  { kind:"request", title:"Medication collection and delivery", description:"Collect chronic medication from Dobsonville Clinic for a resident with limited mobility.", category:"Healthcare", status:"In progress", ward:"Ward 48", location:"Dobsonville Extension 3", priority:"Normal", assignedTo:"Care team", authorName:"Gogo Zanele" },
  { kind:"request", title:"Home visit for elderly resident", description:"Request for a caregiver visit and general wellness assessment.", category:"Home visits", status:"Completed", ward:"Ward 47", location:"Mmesi Park", priority:"Normal", assignedTo:"Thandi Maseko", authorName:"Busi Khumalo" },
  { kind:"request", title:"Child nutrition support referral", description:"Referral for nutritional support for children in a vulnerable household.", category:"Child & family care", status:"Pending", ward:"Ward 49", location:"Dobsonville Gardens", priority:"High", assignedTo:"Social worker", authorName:"Palesa Molefe" },
  { kind:"request", title:"Accessible transport to clinic", description:"Assistance arranging safe transport for a wheelchair user to their clinic appointment.", category:"Disability support", status:"Open", ward:"Ward 48", location:"Dobsonville", priority:"Normal", assignedTo:"", authorName:"Kabelo Mthembu" },
  { kind:"appointment", title:"SASSA document support", description:"Bring your ID and any supporting documents. A staff member can arrange a home visit if needed.", category:"SASSA services", status:"Confirmed", ward:"Ward 47", location:"Councillor's Office, Dobsonville", date:"2026-08-19", time:"09:30", authorName:"Nomsa Mokoena" },
  { kind:"appointment", title:"Caregiver home assessment", description:"Initial home assessment for ongoing support and medication needs.", category:"Home visits", status:"Confirmed", ward:"Ward 47", location:"Dobsonville Extension 2", date:"2026-08-21", time:"11:00", authorName:"Busi Khumalo" },
  { kind:"event", title:"Community health outreach", description:"Free health screenings, wellness advice and referrals. Everyone is welcome.", category:"Outreach", status:"Upcoming", ward:"Ward 47", location:"Dobsonville Community Hall", date:"2026-08-22", time:"09:00", contact:"011 932 1000" },
  { kind:"event", title:"Ward 47 clean-up campaign", description:"Join neighbours and local volunteers to keep our streets clean. Gloves and bags provided.", category:"Campaign", status:"Upcoming", ward:"Ward 47", location:"Meet at Dobsonville Library", date:"2026-08-26", time:"08:00" },
  { kind:"event", title:"Youth skills & careers workshop", description:"Explore training pathways, CV support and local employment opportunities.", category:"Youth", status:"Upcoming", ward:"Ward 48", location:"Dobsonville Youth Centre", date:"2026-09-03", time:"10:00" },
  { kind:"event", title:"Community imbizo with the councillor", description:"An open conversation about service delivery, safety and priorities for our wards.", category:"Imbizo", status:"Upcoming", ward:"Ward 47", location:"Dobsonville Community Hall", date:"2026-09-10", time:"17:00" },
  { kind:"directory", title:"Dobsonville Clinic", description:"Primary healthcare, chronic medication collection, HIV support and referrals.", category:"Healthcare", status:"Active", ward:"Ward 47", location:"Elias Motsoaledi Road, Dobsonville", contact:"011 988 3100", time:"Mon–Fri, 08:00–16:00" },
  { kind:"directory", title:"SASSA Soweto Local Office", description:"Social grants, application support and grant enquiries.", category:"Government", status:"Active", ward:"All wards", location:"Soweto, Johannesburg", contact:"0800 60 10 11", time:"Mon–Fri, 08:00–16:00" },
  { kind:"directory", title:"Dobsonville Community Hall", description:"Local venue for community meetings, outreach programmes and public events.", category:"Community", status:"Active", ward:"Ward 47", location:"Main Road, Dobsonville", contact:"011 932 1000" },
  { kind:"directory", title:"Childline South Africa", description:"Confidential support for children, families and vulnerable young people.", category:"Child & family care", status:"Active", ward:"All wards", location:"National helpline", contact:"116" },
  { kind:"directory", title:"SAPS Dobsonville", description:"Report crime, access victim support and connect with community policing services.", category:"Safety", status:"Active", ward:"Ward 47", location:"Dobsonville, Soweto", contact:"10111" },
  { kind:"opportunity", title:"Community care volunteer", description:"Support home visits and food parcel distribution. Training provided.", category:"Volunteering", status:"Open", ward:"Ward 47", location:"Dobsonville", date:"2026-09-15", contact:"volunteer@wardconnect.org.za" },
  { kind:"opportunity", title:"Youth digital skills programme", description:"Free introductory digital skills training for local young people.", category:"Training", status:"Open", ward:"All wards", location:"Dobsonville Youth Centre", date:"2026-09-20" },
  { kind:"opportunity", title:"Local small business support clinic", description:"Get guidance on registration, funding options and growing your enterprise.", category:"Small business", status:"Open", ward:"All wards", location:"Dobsonville Community Hall", date:"2026-09-25" },
  { kind:"discussion", title:"Street lights on Elias Motsoaledi Road", description:"Several street lights have not been working near the library. Can this be escalated for safer evening travel?", category:"Service delivery", status:"Open", ward:"Ward 47", location:"Near Dobsonville Library", authorName:"Kabelo M." },
  { kind:"discussion", title:"More accessible transport for clinic visits", description:"How can we improve transport options for residents with mobility challenges attending appointments?", category:"Accessibility", status:"Open", ward:"Ward 48", authorName:"Busi K." },
  { kind:"discussion", title:"Ideas for our next youth event", description:"What skills or activities would young people like to see at the next community workshop?", category:"Youth", status:"Open", ward:"Ward 47", authorName:"Thabo S." },
];

export async function ensureSeed() {
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  if (count === 0) {
    await db.insert(users).values([
      { name: "Naledi Mokoena", email: "admin@wardconnect.org.za", passwordHash: hashPassword("Welcome123!"), role: "staff", ward: "Ward 47" },
      { name: "Thabo Dlamini", email: "resident@example.com", passwordHash: hashPassword("Welcome123!"), role: "resident", ward: "Ward 48" },
    ]).onConflictDoNothing();
  }
  const [{ count: recordCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(records);
  if (recordCount === 0) {
    const futureDate = (days: number) => { const date = new Date(); date.setDate(date.getDate() + days); return date.toISOString().slice(0, 10); };
    await db.insert(records).values(demoRecords.map((record, index) => ({ ...record, ...("date" in record && record.date ? { date: futureDate(Math.max(2, (index - 5) * 3)) } : {}) })));
  }
}
