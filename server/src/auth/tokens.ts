import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export interface AuthTokenPayload {
  sub: string; // user id
  email: string;
  role: string;
}

const EXPIRY = '7d';

export function signToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, config.authSecret, { expiresIn: EXPIRY });
}

export function verifyToken(token: string): AuthTokenPayload {
  return jwt.verify(token, config.authSecret) as AuthTokenPayload;
}
