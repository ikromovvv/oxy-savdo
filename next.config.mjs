/** @type {import('next').NextConfig} */
const nextConfig = {
  // Server kodi siqilsa SWC emojilarni matnda \uD83C... ko'rinishida buzadi (bot xabarlari)
  experimental: { serverMinification: false },
  // har bir deploy'ning belgisi: ochiq qolgan sahifa yangi versiyani shundan biladi (lokalda o'zgarmaydi)
  env: { NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA || 'dev' },
  images: { remotePatterns: [{ protocol: 'https', hostname: '**' }] },
  // Ba'zi brauzerlar/botlar /favicon.ico ni so'raydi — ikonka SVG (app/icon.svg)
  async redirects() {
    return [{ source: '/favicon.ico', destination: '/icon.svg', permanent: false }];
  },
};

export default nextConfig;
