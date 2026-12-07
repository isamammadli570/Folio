import {loadEnv, type Plugin} from "vite";
import {defineConfig} from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import * as path from "node:path";

/**
 * The API modules that talk to Supabase, each with a twin in src/api/demo that keeps everything in the browser instead.
 * In demo mode an import of `@/api/<name>` is answered with `src/api/demo/<name>.ts`, so a demo build never contains the
 * Supabase client and a Supabase build never contains the demo store. `src/api/demo/contract.ts` makes the compiler
 * check that every twin exports the same functions with the same types.
 */
const BACKEND_MODULES = new Set([
    "account.api",
    "admin.api",
    "alerts.api",
    "auth.api",
    "catalogue.source",
    "newsletter.api",
    "orders.api",
    "promos.api",
    "reviews.api",
    "session",
    "sync.api",
]);

const demoBackend = (): Plugin => ({
    name: "folio:demo-backend",
    enforce: "pre",
    // Sees `@/api/orders.api` as written, or already turned into an absolute path by the `@` alias.
    resolveId(source) {
        const apiDir = path.resolve(import.meta.dirname, "src/api");
        const normalized = source.startsWith("@/api/") ? path.join(apiDir, source.slice("@/api/".length)) : path.normalize(source);
        if (path.dirname(normalized) !== apiDir) return null;
        const name = path.basename(normalized).replace(/\.ts$/, "");
        return BACKEND_MODULES.has(name) ? path.join(apiDir, "demo", `${name}.ts`) : null;
    },
    // No backend to warm a connection to.
    transformIndexHtml: {
        order: "pre",
        handler: (html) => html.replace(/\n?\s*<link rel="preconnect" href="%VITE_SUPABASE_URL%"[^>]*>/, ""),
    },
});

// https://vite.dev/config/
export default defineConfig(({mode}) => {
    const env = loadEnv(mode, process.cwd(), "VITE_");
    // Demo mode: asked for (`--mode demo`, VITE_DEMO_MODE=true), or no Supabase project to talk to.
    const isDemo = mode === "demo" || env.VITE_DEMO_MODE === "true" || !env.VITE_SUPABASE_URL;

    return {
        define: {
            // Names this build; data the browser saved under another build's name is never read back (see api/client).
            __BUILD_ID__: JSON.stringify(Date.now().toString(36)),
            __DEMO__: JSON.stringify(isDemo),
        },
        plugins: [isDemo && demoBackend(), react(), tailwindcss()],
        resolve: {
            alias: {"@": path.resolve(import.meta.dirname, "./src")},
        },
        build: {
            target: "es2023",
            sourcemap: false,
            chunkSizeWarningLimit: 600,
        },
        test: {
            globals: true,
            environment: "jsdom",
            setupFiles: ["./src/test/setup.ts"],
            include: ["src/**/*.test.{ts,tsx}"],
            css: false,
            coverage: {
                provider: "v8",
                include: ["src/**/*.{ts,tsx}"],
                exclude: ["src/**/*.test.{ts,tsx}", "src/test/**"],
            },
        },
    };
});
