/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  // Self-contained production server output for the Docker image — no effect on `next dev`.
  output: 'standalone',
  env: { NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1' },
};
