import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const upsert = mutation({
  args: {
    sessionId: v.string(),
    context: v.any(),
    turnCount: v.number(),
    readyForNarrative: v.boolean(),
    updatedAt: v.number(),
    createdAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("interviewSessions")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", args.sessionId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        context: args.context,
        turnCount: args.turnCount,
        readyForNarrative: args.readyForNarrative,
        updatedAt: args.updatedAt,
      });
      return existing._id;
    }

    return await ctx.db.insert("interviewSessions", {
      sessionId: args.sessionId,
      context: args.context,
      turnCount: args.turnCount,
      readyForNarrative: args.readyForNarrative,
      updatedAt: args.updatedAt,
      createdAt: args.createdAt ?? args.updatedAt,
    });
  },
});

export const getBySessionId = query({
  args: { sessionId: v.string() },
  handler: async (ctx, { sessionId }) => {
    return await ctx.db
      .query("interviewSessions")
      .withIndex("by_sessionId", (q) => q.eq("sessionId", sessionId))
      .first();
  },
});
