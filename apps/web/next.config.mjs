import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function readRootEnvValue(key) {
  const rootEnvPath = resolve(process.cwd(), '../../.env');
  if (!existsSync(rootEnvPath)) {
    return undefined;
  }

  const line = readFileSync(rootEnvPath, 'utf8')
    .split(/\r?\n/)
    .find((entry) => entry.trim().startsWith(`${key}=`));

  return line?.slice(line.indexOf('=') + 1).trim();
}

const googleClientId =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ??
  process.env.GOOGLE_OAUTH_CLIENT_ID ??
  readRootEnvValue('GOOGLE_OAUTH_CLIENT_ID') ??
  '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_GOOGLE_CLIENT_ID: googleClientId
  }
};

export default nextConfig;
