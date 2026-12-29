# Appkit SIWE Example for React 

A Minimal demo using React so developers can work on their integration with WalletConnect and SIWE using this repository as a template.

1. Install dependencies in the frontend: `pnpm install`

2. Create and complete the .env.local file with your Project Id from https://dashboard.reown.com/

```
VITE_PROJECT_ID=...
```

3. Run the frontend: `pnpm run dev`

4. Create a new console and install dependencies in the server

```
cd server 
pnpm install
```

5. In the `server` folder, copy `.env.test` to `.env` and add your Project Id

```
PROJECT_ID=...
FRONTEND_URL=http://localhost:5174
```

`FRONTEND_URL` is used for CORS and as the expected domain of the sign-in message. Set it to your own URL when you deploy.

6. Run the server:  `pnpm start`

7. Open in your browser http://localhost:5174/ 
(the address must match `FRONTEND_URL`)

## Security note

Earlier versions of this example only checked that the signature matched the message. They accepted messages signed for another website, expired messages and replayed messages. If you copied `server/server.js` before this note was added, update your server so that it:

- stores the nonce in the visitor's session, rejects sign-ins without one, and uses each nonce once
- checks the domain in the message against a value from server config, not from the request
- checks the message expiry

`verifySignature` from `@reown/appkit-siwe` only checks the signature, so it is not enough for a login on its own.

## Reference

- https://docs.reown.com/appkit/react/core/siwe
- https://docs.login.xyz/general-information/siwe-overview/eip-4361