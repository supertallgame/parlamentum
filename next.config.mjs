/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["@electric-sql/pglite"],
  // Vercel production installs omit some tooling; never fail the deploy on lint.
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
