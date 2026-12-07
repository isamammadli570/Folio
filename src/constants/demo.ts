/** True when the site runs without a backend and keeps everything in the visitor's browser (see src/api/demo). */
export const IS_DEMO = __DEMO__;

/** The two ready-made demo accounts, offered on the sign-in page. Public on purpose: they exist only in each browser. */
export const DEMO_ACCOUNTS = {
    reader: {email: "reader@folio.demo", password: "folio-demo"},
    admin: {email: "admin@folio.demo", password: "folio-demo"},
} as const;
