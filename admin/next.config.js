/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Simplified: No static export for now - use standalone build
  output: 'standalone',
  // Set outputFileTracingRoot to fix workspace root warning
  outputFileTracingRoot: require('path').join(__dirname, '../'),
  images: {
    unoptimized: true,
  },
  // Proxy API requests to backend in all modes
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:3000/api/:path*',
      },
      {
        source: '/auth/:path*',
        destination: 'http://localhost:3000/auth/:path*',
      },
    ]
  },
}

module.exports = nextConfig

