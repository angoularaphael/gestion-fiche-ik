/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  experimental: {
    serverComponentsExternalPackages: ['pdfkit'],
  },
  async redirects() {
    return [
      { source: '/chat', destination: '/admin', permanent: false },
      { source: '/favicon.ico', destination: '/favicon.png', permanent: false },
    ];
  },
};

module.exports = nextConfig;
