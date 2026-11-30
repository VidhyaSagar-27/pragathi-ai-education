/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      {
        source: '/((?!google3f97060b3b886551\\.html).*)',
        has: [
          {
            type: 'host',
            value: 'pragathi-ai-education.vercel.app',
          },
        ],
        destination: 'https://pragathi-learnspaces.vercel.app/:path*',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
