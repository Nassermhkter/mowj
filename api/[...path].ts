import { createApp } from "../server/_core/index";

// Vercel invokes this Express application for /api/* requests.
// The SPA is served separately from dist/public as static output.
const app = await createApp({ serveFrontend: false });

export default app;
