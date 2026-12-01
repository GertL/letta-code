import { getSubscribedListenerConnections } from "./connection";
import { isListenerTransportOpen, type ListenerTransport } from "./transport";
import type { ConversationRuntime } from "./types";

export function isApprovalDeliveryReady(
  runtime: ConversationRuntime,
  socket: ListenerTransport,
  originConnectionId: string | undefined,
  originConnectionCanResume: boolean,
): boolean {
  const listener = runtime.listener;
  const scopedSubscribers = getSubscribedListenerConnections(listener, {
    agent_id: runtime.agentId,
    conversation_id: runtime.conversationId,
  });
  if (
    originConnectionCanResume === false &&
    socket === listener.processTransport
  )
    return scopedSubscribers.length > 0;
  const deliveryOwnerId = runtime.activeConnectionId ?? originConnectionId;
  if (deliveryOwnerId) {
    return scopedSubscribers.some(
      (connection) => connection.id === deliveryOwnerId,
    );
  }
  return scopedSubscribers.length > 0 || isListenerTransportOpen(socket);
}

export type ApprovalTransportOpenResult = "open" | "interrupted";

export type WaitForApprovalTransportOpen = (
  isDeliveryReady: () => boolean,
  shouldInterrupt: () => boolean,
) => Promise<ApprovalTransportOpenResult>;

const APPROVAL_TRANSPORT_REOPEN_POLL_MS = 50;

export async function waitForApprovalTransportOpen(
  isDeliveryReady: () => boolean,
  shouldInterrupt: () => boolean,
): Promise<ApprovalTransportOpenResult> {
  if (isDeliveryReady()) return "open";
  while (!shouldInterrupt()) {
    await new Promise((resolve) =>
      setTimeout(resolve, APPROVAL_TRANSPORT_REOPEN_POLL_MS),
    );
    if (isDeliveryReady()) return "open";
  }
  return "interrupted";
}
