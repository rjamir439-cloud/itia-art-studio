/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The /reference prototype is read-only and must never be compiled (CLAUDE.md §4.5).
  // It is excluded via tsconfig "exclude" and .gitignore; nothing here imports from it.
};

export default nextConfig;
