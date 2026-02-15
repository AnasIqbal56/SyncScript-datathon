import { relations } from "drizzle-orm";
import {
    boolean,
    jsonb,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uuid,
    varchar,
    integer,
    primaryKey,
} from "drizzle-orm/pg-core";

// Enums
export const accessLevelEnum = pgEnum("access_level_enum", [
    "view",
    "comment",
    "edit",
]);

export const accountStatusEnum = pgEnum("account_status_enum", [
    "active",
    "pending",
]);

export const globalRoleEnum = pgEnum("global_role_enum", [
    "admin",
    "researcher",
]);

export const vaultRoleEnum = pgEnum("vault_role_enum", [
    "owner",
    "contributor",
    "viewer",
]);

// Accounts Table (synced with auth.users)
export const accounts = pgTable("accounts", {
    id: uuid("id").primaryKey().notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    email: varchar("email", { length: 320 }),
    pictureUrl: varchar("picture_url", { length: 1000 }),
    publicData: jsonb("public_data").$type<Record<string, any>>().default({}).notNull(),
    // SyncScript additions
    globalRole: globalRoleEnum("global_role").default("researcher").notNull(),
    isApproved: boolean("is_approved").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
});

export const accountsRelations = relations(accounts, ({ many }) => ({
    documents: many(documents),
    sharedDocuments: many(sharedDocuments),
    starredDocuments: many(starredDocuments),
    notifications: many(notifications),
    vaultMemberships: many(vaultMembers),
    auditLogs: many(auditLogs),
}));

// Vaults Table
export const vaults = pgTable("vaults", {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    name: text("name").notNull(),
    description: text("description"),
    createdBy: uuid("created_by")
        .references(() => accounts.id, { onDelete: "cascade" })
        .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
});

export const vaultsRelations = relations(vaults, ({ one, many }) => ({
    creator: one(accounts, {
        fields: [vaults.createdBy],
        references: [accounts.id],
    }),
    members: many(vaultMembers),
    sources: many(sources),
    documents: many(documents),
    auditLogs: many(auditLogs),
}));

// Vault Members Table (Many-to-Many)
export const vaultMembers = pgTable("vault_members", {
    userId: uuid("user_id")
        .references(() => accounts.id, { onDelete: "cascade" })
        .notNull(),
    vaultId: uuid("vault_id")
        .references(() => vaults.id, { onDelete: "cascade" })
        .notNull(),
    role: vaultRoleEnum("role").default("viewer").notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
}, (t) => ({
    pk: primaryKey({ columns: [t.userId, t.vaultId] }),
}));

export const vaultMembersRelations = relations(vaultMembers, ({ one }) => ({
    user: one(accounts, {
        fields: [vaultMembers.userId],
        references: [accounts.id],
    }),
    vault: one(vaults, {
        fields: [vaultMembers.vaultId],
        references: [vaults.id],
    }),
}));

// Sources Table
export const sources = pgTable("sources", {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    vaultId: uuid("vault_id")
        .references(() => vaults.id, { onDelete: "cascade" })
        .notNull(),
    title: text("title").notNull(),
    url: text("url"),
    citation: text("citation"),
    metadata: jsonb("metadata_json").$type<Record<string, any>>().default({}),
    cloudinaryPublicId: text("cloudinary_public_id"),
    createdBy: uuid("created_by")
        .references(() => accounts.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
});

export const sourcesRelations = relations(sources, ({ one, many }) => ({
    vault: one(vaults, {
        fields: [sources.vaultId],
        references: [vaults.id],
    }),
    creator: one(accounts, {
        fields: [sources.createdBy],
        references: [accounts.id],
    }),
    annotations: many(annotations),
}));

// Annotations Table
export const annotations = pgTable("annotations", {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    sourceId: uuid("source_id")
        .references(() => sources.id, { onDelete: "cascade" })
        .notNull(),
    content: text("content").notNull(),
    createdBy: uuid("created_by")
        .references(() => accounts.id, { onDelete: "set null" }),
    version: integer("version").default(1).notNull(), // Optimistic locking
    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
});

export const annotationsRelations = relations(annotations, ({ one }) => ({
    source: one(sources, {
        fields: [annotations.sourceId],
        references: [sources.id],
    }),
    creator: one(accounts, {
        fields: [annotations.createdBy],
        references: [accounts.id],
    }),
}));

// Audit Logs Table (Immutable)
export const auditLogs = pgTable("audit_logs", {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    vaultId: uuid("vault_id")
        .references(() => vaults.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
        .references(() => accounts.id, { onDelete: "set null" }),
    actionType: text("action_type").notNull(),
    metadata: jsonb("metadata").$type<Record<string, any>>().default({}),
    timestamp: timestamp("timestamp", { withTimezone: true })
        .defaultNow()
        .notNull(),
});

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
    vault: one(vaults, {
        fields: [auditLogs.vaultId],
        references: [vaults.id],
    }),
    user: one(accounts, {
        fields: [auditLogs.userId],
        references: [accounts.id],
    }),
}));

// Documents Table
export const documents = pgTable("documents", {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    userId: uuid("user_id")
        .references(() => accounts.id, { onDelete: "cascade" })
        .notNull(),
    vaultId: uuid("vault_id")
        .references(() => vaults.id, { onDelete: "cascade" }), // Optional: Documents can belong to a vault
    title: text("title").default("Untitled Document").notNull(),
    content: jsonb("content").$type<any>(),
    isPublic: boolean("is_public").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
});

export const documentsRelations = relations(documents, ({ one, many }) => ({
    owner: one(accounts, {
        fields: [documents.userId],
        references: [accounts.id],
    }),
    vault: one(vaults, {
        fields: [documents.vaultId],
        references: [vaults.id],
    }),
    sharedWith: many(sharedDocuments),
    starredBy: many(starredDocuments),
}));

// Shared Documents Table
export const sharedDocuments = pgTable("shared_documents", {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    documentId: uuid("document_id")
        .references(() => documents.id, { onDelete: "cascade" })
        .notNull(),
    userId: uuid("user_id").references(() => accounts.id, {
        onDelete: "cascade",
    }),
    email: text("email").notNull(),
    accessLevel: accessLevelEnum("access_level").default("view").notNull(),
    status: accountStatusEnum("status").default("pending").notNull(),
    sharedBy: uuid("shared_by")
        .references(() => accounts.id, { onDelete: "cascade" })
        .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
});

export const sharedDocumentsRelations = relations(sharedDocuments, ({ one }) => ({
    document: one(documents, {
        fields: [sharedDocuments.documentId],
        references: [documents.id],
    }),
    user: one(accounts, {
        fields: [sharedDocuments.userId],
        references: [accounts.id],
    }),
    sharedByUser: one(accounts, {
        fields: [sharedDocuments.sharedBy],
        references: [accounts.id],
    }),
}));

// Starred Documents Table
export const starredDocuments = pgTable("starred_documents", {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    documentId: uuid("document_id")
        .references(() => documents.id, { onDelete: "cascade" })
        .notNull(),
    userId: uuid("user_id")
        .references(() => accounts.id, { onDelete: "cascade" })
        .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
});

export const starredDocumentsRelations = relations(starredDocuments, ({ one }) => ({
    document: one(documents, {
        fields: [starredDocuments.documentId],
        references: [documents.id],
    }),
    user: one(accounts, {
        fields: [starredDocuments.userId],
        references: [accounts.id],
    }),
}));

// Trashed Documents Table
export const trashedDocuments = pgTable("trashed_documents", {
    id: uuid("id").primaryKey().notNull(),
    userId: uuid("user_id")
        .references(() => accounts.id, { onDelete: "cascade" })
        .notNull(),
    title: text("title").notNull(),
    content: jsonb("content").$type<any>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
    trashedAt: timestamp("trashed_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
});

export const trashedDocumentsRelations = relations(trashedDocuments, ({ one }) => ({
    user: one(accounts, {
        fields: [trashedDocuments.userId],
        references: [accounts.id],
    }),
}));

// Comments Table
export const comments = pgTable("comments", {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    documentId: uuid("document_id")
        .references(() => documents.id, { onDelete: "cascade" })
        .notNull(),
    userId: uuid("user_id")
        .references(() => accounts.id, { onDelete: "cascade" })
        .notNull(),
    parentCommentId: uuid("parent_comment_id"),
    // Self-reference defined via relations
    content: text("content").notNull(),
    quoteText: text("quote_text"),
    position: jsonb("position"),
    isResolved: boolean("is_resolved").default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
        .defaultNow(),
});

export const commentsRelations = relations(comments, ({ one, many }) => ({
    document: one(documents, {
        fields: [comments.documentId],
        references: [documents.id],
    }),
    user: one(accounts, {
        fields: [comments.userId],
        references: [accounts.id],
    }),
    parentComment: one(comments, {
        fields: [comments.parentCommentId],
        references: [comments.id],
        relationName: "replies",
    }),
    replies: many(comments, {
        relationName: "replies",
    }),
}));

// Notifications Table
export const notifications = pgTable("notifications", {
    id: uuid("id").primaryKey().defaultRandom().notNull(),
    userId: uuid("user_id")
        .references(() => accounts.id, { onDelete: "cascade" })
        .notNull(),
    type: text("type").notNull(), // 'invite', etc.
    title: text("title").notNull(),
    message: text("message"),
    resourceId: uuid("resource_id"), // e.g. shared_documents.id or documents.id
    isRead: boolean("is_read").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
});

export const notificationsRelations = relations(notifications, ({ one }) => ({
    user: one(accounts, {
        fields: [notifications.userId],
        references: [accounts.id],
    }),
}));
