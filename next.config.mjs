/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Tauri serves the static build from disk — no Node server in the app.
  output: 'export',
};

export default nextConfig;
