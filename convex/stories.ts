import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const subjectValidator = v.object({
  name: v.optional(v.string()),
  relationship: v.optional(v.string()),
  era: v.optional(v.string()),
  location: v.optional(v.string()),
  occupation: v.optional(v.string()),
});

export const create = mutation({
  args: {
    sessionId: v.string(),
    subject: subjectValidator,
    narrative: v.string(),
    context: v.any(),
    createdAt: v.number(),
    published: v.boolean(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("stories")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        subject: args.subject,
        narrative: args.narrative,
        context: args.context,
        createdAt: args.createdAt,
        published: args.published,
      });
      return existing._id;
    }

    return await ctx.db.insert("stories", args);
  },
});

export const getBySessionId = query({
  args: { sessionId: v.string() },
  handler: async (ctx, { sessionId }) => {
    return await ctx.db
      .query("stories")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", sessionId))
      .first();
  },
});
