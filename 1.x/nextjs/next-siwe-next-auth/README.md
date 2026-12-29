# Appkit SIWE Example for Next.js Router

A Minimal demo using React so developers can work on their integration with WalletConnect and SIWE using this repository as a template.

1. Install dependencies in the frontend: `pnpm install`

2. Create and complete the .env.local file with your Project Id from https://dashboard.reown.com/

```
NEXT_PUBLIC_PROJECT_ID=...
NEXTAUTH_SECRET=<any-random-text>
NEXTAUTH_URL=http://localhost:3000
```

`NEXTAUTH_URL` is also the expected domain of the sign-in message. Set it to your own URL when you deploy.

3. Run the frontend: `pnpm run dev`

4. Open in your browser http://localhost:3000/ (the address must match `NEXTAUTH_URL`)

## Server side

 It verifies user signatures using NextAuth, through the Sign-In with Ethereum (SIWE) protocol, ensuring the integrity and authenticity of the sign-in process. 

 The nonce is NextAuth's CSRF token, which is tied to the visitor's browser but stays the same until its cookie is cleared. If you need strictly single-use nonces, issue your own and keep track of the used ones on the server.

## Security note

Earlier versions of this example only checked that the signature matched the message. They accepted messages signed for another website, expired messages and messages replayed by another visitor. If you copied `app/api/auth/[...nextauth]/route.ts` before this note was added, update your app so that it:

- compares the nonce in the message with the visitor's own CSRF token, and rejects sign-ins without one
- checks the domain in the message against a value from server config, not from the request
- checks the message expiry

`verifySignature` from `@reown/appkit-siwe` only checks the signature, so it is not enough for a login on its own.

## Reference

- https://docs.reown.com/appkit/react/core/siwe
- https://docs.login.xyz/general-information/siwe-overview/eip-4361
- https://next-auth.js.org/