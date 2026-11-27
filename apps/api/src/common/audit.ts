import type { AdminRequest, ClientInfo } from '../auth/http.js';
import { clientInfo } from '../auth/http.js';
import type { Prisma } from '../generated/prisma/client.js';

/** Qui agit, pour AuditLog. */
export interface Actor extends ClientInfo {
  actorId: string;
}

export function actorOf(request: AdminRequest): Actor {
  return { actorId: request.auth!.user.id, ...clientInfo(request) };
}

export function writeAudit(
  tx: Prisma.TransactionClient,
  actor: Actor,
  action: string,
  entity: string,
  entityId: string,
  change: { before?: object; after?: object } = {},
) {
  return tx.auditLog.create({
    data: { ...actor, action, entity, entityId, ...change },
  });
}
