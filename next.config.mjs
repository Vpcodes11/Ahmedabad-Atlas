/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(), microphone=()' },
];
export default {
  reactStrictMode: true,
  serverExternalPackages: ['pg', 'bcryptjs'],
  async headers() { return [{ source: '/:path*', headers: securityHeaders }]; },
};
