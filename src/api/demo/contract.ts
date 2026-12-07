import type * as AccountApi from "@/api/account.api";
import type * as AdminApi from "@/api/admin.api";
import type * as AlertsApi from "@/api/alerts.api";
import type * as AuthApi from "@/api/auth.api";
import type * as CatalogueSource from "@/api/catalogue.source";
import type * as NewsletterApi from "@/api/newsletter.api";
import type * as OrdersApi from "@/api/orders.api";
import type * as PromosApi from "@/api/promos.api";
import type * as ReviewsApi from "@/api/reviews.api";
import type * as Session from "@/api/session";
import type * as SyncApi from "@/api/sync.api";
import * as account from "@/api/demo/account.api";
import * as admin from "@/api/demo/admin.api";
import * as alerts from "@/api/demo/alerts.api";
import * as auth from "@/api/demo/auth.api";
import * as catalogue from "@/api/demo/catalogue.source";
import * as newsletter from "@/api/demo/newsletter.api";
import * as orders from "@/api/demo/orders.api";
import * as promos from "@/api/demo/promos.api";
import * as reviews from "@/api/demo/reviews.api";
import * as session from "@/api/demo/session";
import * as sync from "@/api/demo/sync.api";

/**
 * Never imported. It exists so `tsc` checks that each demo module can stand in for its Supabase original: the app is
 * type-checked against the originals, and vite.config.ts swaps in these twins for a demo build.
 */
export const DEMO_CONTRACT = {
    account: account satisfies typeof AccountApi,
    admin: admin satisfies typeof AdminApi,
    alerts: alerts satisfies typeof AlertsApi,
    auth: auth satisfies typeof AuthApi,
    catalogue: catalogue satisfies typeof CatalogueSource,
    newsletter: newsletter satisfies typeof NewsletterApi,
    orders: orders satisfies typeof OrdersApi,
    promos: promos satisfies typeof PromosApi,
    reviews: reviews satisfies typeof ReviewsApi,
    session: session satisfies typeof Session,
    sync: sync satisfies typeof SyncApi,
};
