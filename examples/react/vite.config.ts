import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// A plain shop that never reloads the page: the radio must keep playing
// from one page to the next. The package is imported from its source, so
// an edit there shows at once — no build, no release.
const pkg = fileURLToPath(new URL("../../", import.meta.url));

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: [
            { find: "@plusguard/radio/index.css", replacement: `${pkg}index.css` },
            { find: /^@plusguard\/radio$/, replacement: `${pkg}index.ts` },
        ],
    },
    // public/media is a link to the shared media folder.
    server: { port: 5120, strictPort: true, fs: { allow: [pkg] } },
});
