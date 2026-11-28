import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { ROLES, type Role } from '../../db/constants.js';

export const ACCESS_TOKEN_TTL = '8h';
const ALGORITHM = 'HS256';

export interface AccessTokenPayload {
  sub: string;
  role: Role;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign({ role: payload.role }, env.JWT_SECRET, {
    subject: payload.sub,
    expiresIn: ACCESS_TOKEN_TTL,
    algorithm: ALGORITHM,
  });
}

/** Throws on a bad signature, wrong algorithm, expiry or malformed payload. */
export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] });
  if (
    typeof decoded !== 'object' ||
    typeof decoded.sub !== 'string' ||
    !(ROLES as readonly string[]).includes(decoded.role)
  ) {
    throw new Error('Malformed token payload');
  }
  return { sub: decoded.sub, role: decoded.role as Role };
}
