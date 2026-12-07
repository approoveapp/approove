"use client";

import { createContext, useContext } from "react";

export interface ShellClient {
  id: string;
  slug: string;
  name: string;
  version: string;
  /** Publicações com ajustes pedidos pelo cliente. */
  adjust: number;
  /** Publicações enviadas e sem resposta. */
  waiting: number;
}

export interface ShellPost {
  id: string;
  title: string;
  clientId: string;
  scheduledAt: string;
}

export interface ShellData {
  user: { id: string; name: string | null; email: string; image: string | null };
  organization: { name: string; planLabel: string };
  canManage: boolean;
  clients: ShellClient[];
  /** Publicações recentes, para a busca. */
  posts: ShellPost[];
  needsYou: number;
  /** null quando a importação com IA está desligada. */
  aiImports: { used: number; limit: number | null } | null;
}

const ShellContext = createContext<ShellData | null>(null);

export function ShellProvider({ value, children }: { value: ShellData; children: React.ReactNode }) {
  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

/** Dados do workspace carregados uma vez no layout do painel. */
export function useShell() {
  const value = useContext(ShellContext);
  if (!value) throw new Error("useShell fora do painel");
  return value;
}
