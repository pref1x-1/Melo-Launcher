import type { Plugin } from "vite";
import { MONACO_VS_URL } from "../shared/monaco";

const EXTERNAL_RESOURCES_SCRIPT_ORIGINS = [
  "https://chatwoot.hydralauncher.gg",
  "https://forms.hydralauncher.gg",
];

export const contentSecurityPolicy = (
  externalResourcesUrl: string | undefined
): Plugin => ({
  name: "melo:content-security-policy",
  transformIndexHtml: (_html, context) => {
    const scriptSources = [
      "'self'",
      ...(externalResourcesUrl ? [new URL(externalResourcesUrl).origin] : []),
      ...EXTERNAL_RESOURCES_SCRIPT_ORIGINS,
      `${MONACO_VS_URL}/`,
      ...(context.server ? ["'unsafe-inline'"] : []),
    ];

    return [
      {
        tag: "meta",
        attrs: {
          "http-equiv": "Content-Security-Policy",
          content: [
            "default-src 'self'",
            `script-src ${scriptSources.join(" ")}`,
            "style-src 'self' 'unsafe-inline' https:",
            "font-src 'self' data: https:",
            "img-src 'self' data: blob: local: gradient: https:",
            "media-src 'self' data: blob: local: https:",
            "connect-src 'self' https: wss: local: blob:" +
              (context.server ? " http: ws:" : ""),
            "frame-src https:",
            "worker-src 'self' blob:",
            "object-src 'none'",
            "base-uri 'none'",
            "form-action 'none'",
          ].join("; "),
        },
        injectTo: "head-prepend",
      },
    ];
  },
});
