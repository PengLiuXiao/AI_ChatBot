import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

type NextConfigFactory = (
  phase: string,
  context: { defaultConfig: NextConfig }
) => NextConfig;

const allowedDevOrigins = ['localhost', '127.0.0.1'];

const nextConfig: NextConfigFactory = (phase) => ({
  allowedDevOrigins,
  ...(phase === PHASE_DEVELOPMENT_SERVER ? {} : { distDir: '.next/build' })
});

export default nextConfig;
