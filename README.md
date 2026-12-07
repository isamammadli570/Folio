# Folio — Kitab Evi

A portfolio e-commerce site for the classics of philosophy, history, psychology and literature: sixty books, forty-five
authors, three languages (Azerbaijani, English, Russian), in a dark "museum hall" design.

**Live:** https://folio-mu-peach.vercel.app (demo mode: everything is kept in your browser, see below)

## Features

- **Author spotlight** — marble busts, a half-circle with an engraving from each author's world, the author's words in the
  original language with a translation.
- **Catalogue** — search across all three languages, filters (section, period, price, stock) kept in the URL, sorting.
- **Book page** — a 3D book whose thickness follows the page count, a timeline of the work and the author's life, a
  sticky buy bar.
- **Author page** — life in figures, works on the timeline, contemporaries whose lives overlapped.
- **Favourites** — the saved books standing as spines on a shelf, with the shelf's value and the centuries it spans.
- **Cart and checkout** — fly-to-cart animation, free-delivery progress, a three-step demo checkout with validation.
- **Accounts** — sign-up, sign-in (email or Google), profile, saved addresses, order history, cancelling a new order,
  a cart and favourites that follow the reader across devices.
- **Reviews and promo codes** — only buyers may review a book; percentage codes with expiry and usage limits.
- **Admin panel** — dashboard, orders with live arrivals, customers, catalogue and author editor with image upload,
  promo codes, newsletter list, back-in-stock requests.
- **Everywhere** — an animated logo, scroll reveals from a single IntersectionObserver, transform/opacity-only animation,
  "reduce motion" respected, a NextCook-style sidebar on phones, Ctrl K search.

## Stack

Vite · React 19 · TypeScript (strict) · Tailwind CSS 4 · TanStack Query · React Router 7 · react-hook-form · i18next ·
Radix UI · Vitest.

Back end: Supabase (Postgres with row-level security, Auth, Storage, Realtime). The schema, policies and the order,
cancel and promo functions are in `supabase/migrations`.

### Demo mode

The live site runs without a backend. Every `src/api/*.api.ts` module that talks to Supabase has a twin in
`src/api/demo` that keeps the same tables in the visitor's localStorage and enforces the same rules (stock, prices,
promo codes, who may see or change what). The first visit seeds the catalogue from `src/data` plus sample customers,
orders and reviews. Vite picks the twins at build time (`vite.config.ts`), so each build carries only one back end, and
`src/api/demo/contract.ts` makes the compiler check that both export the same functions.

Demo mode is on when `VITE_SUPABASE_URL` is not set, or with `VITE_DEMO_MODE=true` / `npm run dev:demo`. The sign-in page
offers two ready accounts: `reader@folio.demo` and `admin@folio.demo` (password `folio-demo`). Password reset and
Google sign-in need a server and are switched off.

## Run

```bash
npm install
npm run dev:demo   # no backend needed
npm run dev        # against the Supabase project in .env.local (see .env.example)
```

```bash
npm run build      # type-check and production build into dist/
npm run test:run   # unit tests
npm run lint
```

## Roadmap

1. ✅ Front end with local data, deployed on Vercel
2. ✅ Supabase: database, auth, orders, storage
3. ✅ Admin panel
4. ✅ Demo mode: the same app with no backend

## Image credits

- Author busts are AI-generated.
- The engravings and paintings in the author half-circles are public-domain works from Wikimedia Commons.
- This is a portfolio project: orders are not real and no payment is taken.
