import { createRequire } from 'node:module';
import {
  OAuthError,
  OAuthErrorCode,
  type AuthInfo,
  type OAuthTokenVerifier,
} from '@modelcontextprotocol/server';

const require = createRequire(import.meta.url);
const { verifyAccessToken } = require('../../src/utils/accessToken.js') as {
  verifyAccessToken(token: string): JwtClaims;
};
const User = require('../../src/models/User.js') as UserModel;

interface JwtClaims {
  sub?: unknown;
  userId?: unknown;
  exp?: unknown;
}

interface UserRecord {
  _id: { toString(): string };
  diet: string;
  allergens: string[];
  address: string;
  defaultBudget: number;
}

interface UserModel {
  findById(id: string): {
    select(fields: string): {
      lean(): Promise<UserRecord | null>;
    };
  };
}

function invalidToken(): OAuthError {
  return new OAuthError(OAuthErrorCode.InvalidToken, 'Bearer token is invalid or expired');
}

export const tokenVerifier: OAuthTokenVerifier = {
  async verifyAccessToken(token): Promise<AuthInfo> {
    let claims: JwtClaims;
    try {
      claims = verifyAccessToken(token);
    } catch {
      throw invalidToken();
    }

    if (
      typeof claims.sub !== 'string' ||
      !/^[a-f\d]{24}$/i.test(claims.sub) ||
      claims.userId !== claims.sub ||
      typeof claims.exp !== 'number' ||
      !Number.isFinite(claims.exp)
    ) {
      throw invalidToken();
    }

    const user = await User.findById(claims.sub)
      .select('_id diet allergens address defaultBudget')
      .lean();
    if (!user) throw invalidToken();

    return {
      token,
      clientId: 'twiggy-genie-user',
      scopes: [],
      expiresAt: claims.exp,
      extra: {
        userId: user._id.toString(),
        diet: user.diet,
        allergens: user.allergens,
        address: user.address,
        defaultBudget: user.defaultBudget,
      },
    };
  },
};

export interface AuthenticatedPrincipal {
  userId: string;
  address: string;
  profile: {
    diet: 'veg' | 'nonveg' | 'jain' | 'eggetarian';
    allergens: string[];
    defaultBudget: number;
  };
}

export function getPrincipal(authInfo: AuthInfo | undefined): AuthenticatedPrincipal {
  const extra = authInfo?.extra;
  if (
    !extra ||
    typeof extra.userId !== 'string' ||
    !['veg', 'nonveg', 'jain', 'eggetarian'].includes(String(extra.diet)) ||
    !Array.isArray(extra.allergens) ||
    !extra.allergens.every((allergen) => typeof allergen === 'string') ||
    typeof extra.defaultBudget !== 'number' ||
    !Number.isFinite(extra.defaultBudget) ||
    extra.defaultBudget < 0 ||
    typeof extra.address !== 'string'
  ) {
    throw new Error('Authenticated user context is missing or invalid');
  }

  return {
    userId: extra.userId,
    address: extra.address,
    profile: {
      diet: extra.diet as AuthenticatedPrincipal['profile']['diet'],
      allergens: extra.allergens,
      defaultBudget: extra.defaultBudget,
    },
  };
}
