/** @type {import('next').NextConfig} */
const nextConfig = {
  // pg is a server-only package; keep it external to the server bundle.
  serverExternalPackages: ["pg"],
};

export default nextConfig;
