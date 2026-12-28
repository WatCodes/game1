import { PACKS } from '../content/monetization';
import { nativePlugin, platformName } from './native';
import { PREVIEW } from './preview';

/**
 * In-app purchases, through @capgo/native-purchases (StoreKit 2 on iOS, Play
 * Billing on Android). The rule that matters: a transaction is finished only
 * after the game has paid it out AND saved. Until then the store keeps handing it
 * back, so a crash, a dead battery or a parent approving it tomorrow can delay a
 * purchase but never lose one. `autoFinishTransactions: false` in
 * capacitor.config.ts is the other half of that; don't remove it.
 */

/** The parts of the plugin's Transaction this game reads. */
export interface StoreTransaction {
  transactionId?: string;
  productIdentifier: string;
  purchaseToken?: string; // Android
  purchaseState?: string; // Android: '1' purchased, '2' pending
  revocationDate?: string; // iOS: refunded
}

export interface PurchasesPlugin {
  getProducts(o: { productIdentifiers: string[]; productType: 'inapp' }): Promise<{ products: { identifier: string; priceString: string }[] }>;
  purchaseProduct(o: { productIdentifier: string; productType: 'inapp'; quantity: number; isConsumable: boolean; autoAcknowledgePurchases: boolean }): Promise<StoreTransaction>;
  getUnfinishedTransactions(): Promise<{ transactions: StoreTransaction[] }>;
  getPurchases(o: { productType: 'inapp' }): Promise<{ purchases: StoreTransaction[] }>;
  finishTransaction(o: { transactionId: string }): Promise<void>;
  consumePurchase(o: { purchaseToken: string }): Promise<void>;
  addListener(event: 'transactionUpdated', cb: (t: StoreTransaction) => void): Promise<unknown>;
}

/** Pays a transaction out. True once it is safely saved, or had been already. */
export type Deliver = (productId: string, transaction: string) => boolean;
export type BuyResult = 'bought' | 'cancelled' | 'pending' | 'failed';

const bridge = () => nativePlugin<PurchasesPlugin>('NativePurchases');

/** Pay out, then finish. False leaves it with the store to try again next launch. */
export async function settleTransaction(plugin: PurchasesPlugin, t: StoreTransaction, deliver: Deliver, android: boolean): Promise<boolean> {
  // Not paid for yet (cash at a shop, a parent's approval): it comes back when it is.
  if (android && t.purchaseState !== '1') return false;
  const key = (android ? t.purchaseToken : undefined) ?? t.transactionId;
  if (!key) return false;
  // A refund also arrives as an update. Finish it, but pay nothing.
  if (!t.revocationDate && !deliver(t.productIdentifier, key)) return false;
  try {
    if (android) await plugin.consumePurchase({ purchaseToken: key });
    else await plugin.finishTransaction({ transactionId: key });
  } catch {
    // Paid out and saved. The store will offer it again and `deliver` will know it.
  }
  return true;
}

let started: PurchasesPlugin | null = null;

/** Listen for purchases finishing outside the game, and pay out any left over. Once per launch. */
export async function startPurchases(deliver: Deliver): Promise<void> {
  const plugin = bridge();
  if (!plugin || started === plugin) return;
  started = plugin;
  const android = platformName() === 'android';
  try {
    await plugin.addListener('transactionUpdated', (t) => void settleTransaction(plugin, t, deliver, android));
    const waiting = android
      ? (await plugin.getPurchases({ productType: 'inapp' })).purchases
      : (await plugin.getUnfinishedTransactions()).transactions;
    for (const t of waiting) await settleTransaction(plugin, t, deliver, android);
  } catch {
    // No store to reach. Nothing is lost: it is all still there next launch.
  }
}

/** Pack id → the store's own price. Empty means there is nothing to sell. */
export async function loadPrices(): Promise<Record<string, string>> {
  const plugin = bridge();
  if (!plugin) return PREVIEW ? Object.fromEntries(PACKS.map((p) => [p.id, p.previewPrice])) : {};
  try {
    const { products } = await plugin.getProducts({ productIdentifiers: PACKS.map((p) => p.id), productType: 'inapp' });
    return Object.fromEntries(products.map((p) => [p.identifier, p.priceString]));
  } catch {
    return {};
  }
}

/** The plugin reports these as messages on iOS and codes on Android. */
export function readFailure(err: unknown): BuyResult {
  const { message = '', code = '' } = (err ?? {}) as { message?: string; code?: string };
  const text = `${code} ${message}`.toLowerCase();
  if (text.includes('cancel')) return 'cancelled';
  if (text.includes('pending')) return 'pending';
  return 'failed';
}

export async function buyPack(productId: string, deliver: Deliver): Promise<BuyResult> {
  const plugin = bridge();
  if (!plugin) return PREVIEW && deliver(productId, `preview-${Date.now()}`) ? 'bought' : 'failed';
  try {
    const t = await plugin.purchaseProduct({
      productIdentifier: productId,
      productType: 'inapp',
      quantity: 1,
      isConsumable: false, // Android would consume it before we've paid out; settleTransaction does it after
      autoAcknowledgePurchases: false,
    });
    return (await settleTransaction(plugin, { ...t, productIdentifier: t.productIdentifier || productId }, deliver, platformName() === 'android')) ? 'bought' : 'pending';
  } catch (err) {
    return readFailure(err);
  }
}
