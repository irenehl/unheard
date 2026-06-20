import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  testimonies: defineTable({
    // Entry type and category
    type: v.union(v.literal("honor"), v.literal("tell")),
    category: v.union(
      v.literal("work"),
      v.literal("family"),
      v.literal("health"),
      v.literal("love"),
      v.literal("money"),
      v.literal("education"),
      v.literal("courage")
    ),

    // Author fields
    authorId: v.optional(v.string()),
    authorName: v.optional(v.string()),
    authorProfession: v.optional(v.string()),
    authorCountry: v.optional(v.string()),
    isAnonymous: v.boolean(),

    // Text versions — originalText is sacred and never modified
    originalText: v.string(),
    originalMarkdown: v.optional(v.string()),
    originalLanguage: v.string(),
    editedText: v.string(),
    editedMarkdown: v.optional(v.string()),
    translatedText: v.record(v.string(), v.string()),
    translatedMarkdown: v.optional(v.record(v.string(), v.string())),
    photoStorageId: v.optional(v.id("_storage")),
    subjectName: v.optional(v.string()),
    subjectProfession: v.optional(v.string()),
    subjectCountry: v.optional(v.string()),

    // Moderation and metadata
    status: v.union(v.literal("published"), v.literal("removed")),
    flagCount: v.number(),
    createdAt: v.number(),
    editedAt: v.optional(v.number()),
  })
    .index("by_createdAt", ["createdAt"])
    .index("by_type", ["type", "createdAt"])
    .index("by_category", ["category", "createdAt"])
    .index("by_status", ["status", "createdAt"])
    .index("by_status_type_createdAt", ["status", "type", "createdAt"])
    .index("by_status_category_createdAt", ["status", "category", "createdAt"])
    .index("by_authorId", ["authorId", "createdAt"]),

  profiles: defineTable({
    storageId: v.id("_storage"),
    name: v.string(),
    profession: v.string(),
    country: v.string(),
    submittedBy: v.optional(v.string()),
    status: v.union(v.literal("published"), v.literal("removed")),
    createdAt: v.number(),
  })
    .index("by_status", ["status", "createdAt"])
    .index("by_submittedBy", ["submittedBy", "createdAt"]),

  stories: defineTable({
    sessionId: v.string(),
    subject: v.object({
      name: v.optional(v.string()),
      relationship: v.optional(v.string()),
      era: v.optional(v.string()),
      location: v.optional(v.string()),
      occupation: v.optional(v.string()),
    }),
    narrative: v.string(),
    context: v.any(),
    createdAt: v.number(),
    published: v.boolean(),
  }).index("by_sessionId", ["sessionId"]),

  interviewSessions: defineTable({
    sessionId: v.string(),
    context: v.any(),
    turnCount: v.number(),
    readyForNarrative: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_sessionId", ["sessionId"]),
});
