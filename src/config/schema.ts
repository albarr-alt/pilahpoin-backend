import {
  pgTable,
  pgEnum,
  serial,
  varchar,
  timestamp,
  text,
  integer,
  boolean,
  numeric,
} from "drizzle-orm/pg-core";

export const USER_ROLES = ["customer", "admin"] as const;
export const DEPOSIT_STATUSES = ["pending", "approved", "rejected"] as const;
export const REDEMPTION_STATUSES = [
  "pending",
  "approved",
  "completed",
  "rejected",
] as const;
export const POINT_TRANSACTION_TYPES = ["earn", "redeem", "refund"] as const;

export const userRoleEnum = pgEnum("user_role", USER_ROLES);
export const depositStatusEnum = pgEnum("deposit_status", DEPOSIT_STATUSES);
export const redemptionStatusEnum = pgEnum(
  "redemption_status",
  REDEMPTION_STATUSES
);
export const pointTransactionTypeEnum = pgEnum(
  "point_transaction_type",
  POINT_TRANSACTION_TYPES
);

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),

  username: varchar("username", { length: 50 }).notNull(),

  email: varchar("email", { length: 100 }).notNull().unique(),

  password: varchar("password", { length: 255 }).notNull(),

  role: userRoleEnum("role").notNull().default("customer"),

  pointsBalance: integer("points_balance").notNull().default(0),

  createdAt: timestamp("created_at").defaultNow().notNull(),

  updatedAt: timestamp("updated_at")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const wasteCategoriesTable = pgTable("waste_categories", {
  id: serial("id").primaryKey(),

  name: varchar("name", { length: 100 }).notNull().unique(),

  description: text("description"),

  pointsPerKg: integer("points_per_kg").notNull(),

  isActive: boolean("is_active").notNull().default(true),

  createdAt: timestamp("created_at").defaultNow().notNull(),

  updatedAt: timestamp("updated_at")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const wasteDepositsTable = pgTable("waste_deposits", {
  id: serial("id").primaryKey(),

  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),

  categoryId: integer("category_id")
    .notNull()
    .references(() => wasteCategoriesTable.id),

  imageUrl: text("image_url").notNull(),

  imagePublicId: varchar("image_public_id", { length: 255 }).notNull(),

  estimatedWeightKg: numeric("estimated_weight_kg", {
    precision: 10,
    scale: 2,
  }),

  actualWeightKg: numeric("actual_weight_kg", {
    precision: 10,
    scale: 2,
  }),

  pointsAwarded: integer("points_awarded").notNull().default(0),

  status: depositStatusEnum("status").notNull().default("pending"),

  customerNotes: text("customer_notes"),

  adminNotes: text("admin_notes"),

  verifiedBy: integer("verified_by").references(() => usersTable.id, {
    onDelete: "set null",
  }),

  verifiedAt: timestamp("verified_at"),

  createdAt: timestamp("created_at").defaultNow().notNull(),

  updatedAt: timestamp("updated_at")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),

  name: varchar("name", { length: 150 }).notNull(),

  description: text("description"),

  pointsCost: integer("points_cost").notNull(),

  stock: integer("stock").notNull().default(0),

  imageUrl: text("image_url").notNull(),

  imagePublicId: varchar("image_public_id", { length: 255 }).notNull(),

  isActive: boolean("is_active").notNull().default(true),

  createdAt: timestamp("created_at").defaultNow().notNull(),

  updatedAt: timestamp("updated_at")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const redemptionsTable = pgTable("redemptions", {
  id: serial("id").primaryKey(),

  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),

  productId: integer("product_id")
    .notNull()
    .references(() => productsTable.id),

  quantity: integer("quantity").notNull().default(1),

  pointsUsed: integer("points_used").notNull(),

  status: redemptionStatusEnum("status").notNull().default("pending"),

  notes: text("notes"),

  adminNotes: text("admin_notes"),

  handledBy: integer("handled_by").references(() => usersTable.id, {
    onDelete: "set null",
  }),

  handledAt: timestamp("handled_at"),

  createdAt: timestamp("created_at").defaultNow().notNull(),

  updatedAt: timestamp("updated_at")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const pointTransactionsTable = pgTable("point_transactions", {
  id: serial("id").primaryKey(),

  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),

  type: pointTransactionTypeEnum("type").notNull(),

  amount: integer("amount").notNull(),

  balanceAfter: integer("balance_after").notNull(),

  description: text("description").notNull(),

  depositId: integer("deposit_id").references(() => wasteDepositsTable.id, {
    onDelete: "set null",
  }),

  redemptionId: integer("redemption_id").references(() => redemptionsTable.id, {
    onDelete: "set null",
  }),

  createdAt: timestamp("created_at").defaultNow().notNull(),
});
