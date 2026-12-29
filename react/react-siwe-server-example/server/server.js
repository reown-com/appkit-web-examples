import cors from 'cors';
import express from 'express';
import Session from 'express-session';
import { generateNonce } from 'siwe';
import { createPublicClient, http } from 'viem'
import { parseSiweMessage } from 'viem/siwe'


// get env variables
import dotenv from 'dotenv';
dotenv.config();
// get Project ID
const projectId = process.env.PROJECT_ID;
// URL of your frontend. Sign-in messages made for any other domain are rejected,
// so this must come from server config, never from the request.
const frontendUrl = new URL(process.env.FRONTEND_URL || 'http://localhost:5174');

const app = express();

// configure cors and sessions
app.use(cors({
  origin: frontendUrl.origin,
  credentials: true,
}))
app.use(express.json())
app.use(Session({
  name: 'siwe-quickstart',
  secret: "siwe-quickstart-secret",
  resave: false, // a parallel request must not write a used nonce back
  saveUninitialized: true,
  cookie: { secure: false, sameSite: true }
}));

const saveSession = (req) =>
  new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()));
  });

// generate a nonce and keep it in the visitor's session, to compare it in /verify
app.get('/nonce', function (req, res) {
    console.log("/nonce");
    req.session.nonce = generateNonce();
    req.session.save((error) => {
      if (error) {
        return res.status(500).json({ message: 'Could not save the nonce' });
      }
      res.setHeader('Content-Type', 'text/plain');
      res.send(req.session.nonce);
    });
});

// verify the message
app.post('/verify', async (req, res) => {
    try {
      if (!req.body.message) {
        return res.status(400).json({ error: 'SiweMessage is undefined' });
      }
      const { message, signature } = req.body;

      // Each nonce is valid for one attempt: remove it before verifying.
      const nonce = req.session.nonce;
      req.session.nonce = null;
      await saveSession(req);

      // verifySiweMessage skips the nonce check when nonce is undefined,
      // so a missing nonce has to be rejected here.
      if (!nonce) {
        throw new Error('Request a nonce before signing in');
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
        signature,
        domain: frontendUrl.host,
        nonce,
      });

      if (!isValid) {
        throw new Error('Invalid sign-in message or signature');
      }

      // save the session with the address and chainId (SIWESession)
      req.session.siwe = { address, chainId };
      req.session.save(() => res.status(200).send(true));
    } catch (e) {
      // clean the session
      req.session.siwe = null;
      req.session.nonce = null;
      req.session.save(() => res.status(500).json({ message: e.message }));
    }
  });

  // get the session
  app.get('/session', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    console.log("/session", req.session.siwe);

    res.send(req.session.siwe);
  });

  // signout and clean the session
  app.get('/signout', (req, res) => {
    req.session.siwe = null;
    req.session.nonce = null;
    console.log("/singout");
    req.session.save(() => res.send({}));
  });

// start the server
const listener = app.listen(8080, () =>
	console.log('Listening on port ' + listener.address().port),
);