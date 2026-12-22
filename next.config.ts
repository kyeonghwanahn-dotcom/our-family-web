import type {NextConfig} from 'next';
// Standard Next.js deployment is required for the YouTube metadata API.
// Keep unoptimized images from the existing configuration.
const nextConfig:NextConfig={images:{unoptimized:true}};
export default nextConfig;
