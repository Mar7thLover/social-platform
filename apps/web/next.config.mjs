/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@social/types'],
  // We lint centrally via Turbo (`pnpm lint`) with the shared flat config,
  // so skip Next's own ESLint pass during builds.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
