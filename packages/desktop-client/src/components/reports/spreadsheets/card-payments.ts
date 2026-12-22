import { send } from '@actual-app/core/platform/client/connection';

/**
 * Money coming into a credit card is a bill payment or a refund, never
 * income. Returns a filter that drops those transactions from reports.
 */
export async function excludeCardPaymentsFilter() {
  const prefs = await send('preferences/get');
  const cardIds = Object.keys(prefs ?? {})
    .filter(key => key.startsWith('cc-card-'))
    .map(key => key.slice('cc-card-'.length));
  if (cardIds.length === 0) return {};
  return {
    $or: [
      { amount: { $lte: 0 } },
      { $and: cardIds.map(id => ({ account: { $ne: id } })) },
    ],
  };
}
