import type {NewOrder} from "@/api/admin.api";

/**
 * The demo's stand-in for Supabase Realtime: an order placed in one tab reaches the admin panel open in another tab of
 * the same browser (BroadcastChannel). Each side opens its own channel, so the sender's tab hears it too.
 */
const CHANNEL = "folio.demo.orders";

export const announceOrder = (order: NewOrder) => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage(order);
    channel.close();
};

export const listenForOrders = (listener: (order: NewOrder) => void): (() => void) => {
    if (typeof BroadcastChannel === "undefined") return () => undefined;
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (event: MessageEvent<NewOrder>) => listener(event.data);
    return () => channel.close();
};
