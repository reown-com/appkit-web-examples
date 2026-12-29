import NextAuth from 'next-auth';
import credentialsProvider from 'next-auth/providers/credentials';
import { type SIWESession } from '@reown/appkit-siwe'
import { createPublicClient, http } from 'viem'
import { parseSiweMessage } from 'viem/siwe'

declare module 'next-auth' {
  interface Session extends SIWESession {
    address: string;
    chainId: number;
  }
}

const nextAuthSecret = process.env.NEXTAUTH_SECRET;
if (!nextAuthSecret) {
  throw new Error('NEXTAUTH_SECRET is not set');
}

// Sign-in messages made for any other domain are rejected, so the expected domain
// must come from server config, never from the request.
const nextAuthUrl = process.env.NEXTAUTH_URL;
if (!nextAuthUrl) {
  throw new Error('NEXTAUTH_URL is not set');
}
const expectedDomain = new URL(nextAuthUrl).host;

const projectId = process.env.NEXT_PUBLIC_PROJECT_ID;
if (!projectId) {
  throw new Error('NEXT_PUBLIC_PROJECT_ID is not set');
}

const providers = [
  credentialsProvider({
    name: 'Ethereum',
    credentials: {
      message: {
        label: 'Message',
        type: 'text',
        placeholder: '0x0',
      },
      signature: {
        label: 'Signature',
        type: 'text',
        placeholder: '0x0',
      },
    },
    async authorize(credentials, req) {
      try {
        if (!credentials?.message) {
          throw new Error('SiweMessage is undefined');
        }
        const { message, signature } = credentials;

        // The nonce is the CSRF token. NextAuth has already checked it against this
        // browser's signed cookie, so a nonce from another visitor doesn't get here.
        // verifySiweMessage skips the nonce check when nonce is undefined,
        // so a missing nonce has to be rejected here.
        const nonce = req.body?.csrfToken;
        if (!nonce) {
          throw new Error('Missing nonce');
        }

        const { address, chainId } = parseSiweMessage(message);
        if (!address || !chainId) {
          throw new Error('Invalid SIWE message');
        }

        const publicClient = createPublicClient(
          {
            transport: http(
              `https://rpc.walletconnect.org/v1/?chainId=eip155:${chainId}&projectId=${projectId}`
            )
          }
        );
        // A valid signature alone is not a login: it could come from a message signed
        // for another site. verifySiweMessage also checks the domain, nonce and expiry.
        // https://viem.sh/docs/siwe/actions/verifySiweMessage
        const isValid = await publicClient.verifySiweMessage({
          message,
          signature: signature as `0x${string}`,
          domain: expectedDomain,
          nonce,
        });

        if (isValid) {
          return {
            id: `eip155:${chainId}:${address}`,
          };
        }

        return null;
      } catch (e) {
        return null;
      }
    },
  }),
];

const handler = NextAuth({
  // https://next-auth.js.org/configuration/providers/oauth
  secret: nextAuthSecret,
  providers,
  session: {
    strategy: 'jwt',
  },
  callbacks: {
    session({ session, token }) {
      if (!token.sub) {
        return session;
      }

      const [, chainId, address] = token.sub.split(':');
      if (chainId && address) {
        session.address = address;
        session.chainId = parseInt(chainId, 10);
      }

      return session;
    },
  },
});

export { handler as GET, handler as POST };
