import { pgTable, serial, text, timestamp, integer } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("resident"),
  ward: text("ward").notNull().default("Ward 47"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const records = pgTable("records", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  category: text("category").notNull().default("General"),
  status: text("status").notNull().default("Open"),
  ward: text("ward").notNull().default("Ward 47"),
  location: text("location").notNull().default(""),
  date: text("date").notNull().default(""),
  time: text("time").notNull().default(""),
  contact: text("contact").notNull().default(""),
  priority: text("priority").notNull().default("Normal"),
  assignedTo: text("assigned_to").notNull().default(""),
  authorName: text("author_name").notNull().default(""),
  createdBy: integer("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type CivicRecord = typeof records.$inferSelect;
export type User = typeof users.$inferSelect;
