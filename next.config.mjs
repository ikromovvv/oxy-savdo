/** @type {import('next').NextConfig} */
const nextConfig = {
  // Server kodi siqilsa SWC emojilarni matnda \uD83C... ko'rinishida buzadi (bot xabarlari)
  experimental: { serverMinification: false },
  images: { remotePatterns: [{ protocol: 'https', hostname: '**' }] },
  // Ba'zi brauzerlar/botlar /favicon.ico ni so'raydi — ikonka SVG (app/icon.svg)
  async redirects() {
    return [{ source: '/favicon.ico', destination: '/icon.svg', permanent: false }];
  },
};

export default nextConfig;
