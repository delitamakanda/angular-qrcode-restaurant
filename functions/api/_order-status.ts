// Order status flow enforced by the Function. `src/app/core/constants/order.constants.ts`
// keeps a copy for the client; `order.constants.spec.ts` fails if the two diverge.

export const ORDER_STATUSES = [
  'pending',
  'accepted',
  'preparing',
  'ready',
  'cancelled',
  'completed',
] as const;

export type OrderStatusName = (typeof ORDER_STATUSES)[number];

/** Nominal journey; `cancelled` is outside the flow. */
export const ORDER_STATUS_FLOW: readonly OrderStatusName[] = [
  'pending',
  'accepted',
  'preparing',
  'ready',
  'completed',
];

export const isOrderStatus = (value: unknown): value is OrderStatusName =>
  typeof value === 'string' && (ORDER_STATUSES as readonly string[]).includes(value);

/** Next step of the flow, or cancellation. Final statuses (and unknown ones) have none. */
export const nextStatuses = (status: string): readonly OrderStatusName[] => {
  const index = (ORDER_STATUS_FLOW as readonly string[]).indexOf(status);
  if (index === -1 || index === ORDER_STATUS_FLOW.length - 1) return [];
  return [ORDER_STATUS_FLOW[index + 1], 'cancelled'];
};

export const canTransition = (from: string, to: OrderStatusName): boolean =>
  nextStatuses(from).includes(to);
