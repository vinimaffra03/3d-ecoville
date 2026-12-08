"use client";
import { createAuthClient } from "better-auth/react";

// Mesmo domínio do site: sem baseURL, o cliente usa /api/auth da página aberta.
export const authClient = createAuthClient();
