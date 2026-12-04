import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A área é 100% por aluna (tudo depende do cookie de sessão), então fica no
  // modelo dinâmico clássico em vez de Cache Components. Ver CONTEXTO.md.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  serverExternalPackages: ["postgres"],
  // fontes do card de story (lidas do disco em tempo de execução)
  outputFileTracingIncludes: { "/api/story/[chave]": ["./src/assets/fonts/*"] },
  experimental: {
    serverActions: { bodySizeLimit: "12mb" },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
};

export default nextConfig;
