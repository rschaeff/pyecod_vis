/** @type {import('next').NextConfig} */
const nextConfig = {
  // Disable strict mode for development to avoid double-rendering
  reactStrictMode: true,
  // ~/package-lock.json makes Next infer the home directory as the workspace root; pin it to this project
  outputFileTracingRoot: __dirname,
}

module.exports = nextConfig
