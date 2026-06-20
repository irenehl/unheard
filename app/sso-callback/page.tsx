"use client";

import {
  AuthenticateWithRedirectCallback,
  ClerkProvider,
} from "@clerk/nextjs";

export default function SSOCallbackPage() {
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();

  if (!publishableKey) {
    return (
      <main style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
        <p>Authentication is not configured.</p>
      </main>
    );
  }

  return (
    <ClerkProvider publishableKey={publishableKey}>
      <AuthenticateWithRedirectCallback />
    </ClerkProvider>
  );
}
