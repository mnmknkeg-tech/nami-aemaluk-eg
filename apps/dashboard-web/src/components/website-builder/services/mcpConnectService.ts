/**
 * mcpConnectService.ts — the merchant MCP connect key.
 *
 * Lets the merchant wire ANY MCP-capable chat (Claude, Cursor, …) to their
 * site: one URL + one key generated in the builder UI, revocable anytime.
 */

import { apiRequest } from '../../../lib/api/client';

export interface MCPTokenStatus {
  active: boolean;
  hint?: string;
  createdAt?: string;
}

export interface MCPTokenCreated {
  token: string;
  hint: string;
  mcpUrl: string;
}

const unwrap = (payload: unknown): unknown => {
  const p = payload as { data?: unknown } | null;
  return (p && typeof p === 'object' && 'data' in p ? p.data : payload) ?? {};
};

export const getMCPTokenStatus = async (): Promise<MCPTokenStatus> =>
  (await unwrap(await apiRequest('/shops/me/mcp/token'))) as MCPTokenStatus;

export const createMCPToken = async (label?: string): Promise<MCPTokenCreated> =>
  (await unwrap(
    await apiRequest('/shops/me/mcp/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: label || 'اتصال الشات' }),
    })
  )) as MCPTokenCreated;

export const revokeMCPToken = async (): Promise<void> => {
  await apiRequest('/shops/me/mcp/token', { method: 'DELETE' });
};
