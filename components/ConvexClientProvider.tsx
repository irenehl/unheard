"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";
import { ReactNode, useMemo } from "react";
import { getNormalizedConvexUrl, isConvexConfigured } from "@/lib/convexUrl";

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const convex = useMemo(() => {
    if (!isConvexConfigured()) {
      return null;
    }

    try {
      return new ConvexReactClient(getNormalizedConvexUrl());
    } catch {
      return null;
    }
  }, []);

  if (!convex) {
    return <>{children}</>;
  }

  return <ConvexProvider client={convex}>{children}</ConvexProvider>;
}
