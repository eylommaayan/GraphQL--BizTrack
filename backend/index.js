import express from "express";
import http from "http";
import cors from "cors";
import dotenv from "dotenv";
import passport from "passport";
import session from "express-session";
import connectMongo from "connect-mongodb-session";

import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express5";
import { ApolloServerPluginDrainHttpServer } from "@apollo/server/plugin/drainHttpServer";
import { buildContext } from "graphql-passport";

import mergedResolvers from "./resolvers/index.js";
import mergedTypeDefs from "./typeDefs/index.js";

import { connectDB } from "./db/connectDB.js";
import { configurePassport } from "./passport/passport.config.js";

// Load backend/.env no matter which folder the server is started from
dotenv.config({ path: new URL("./.env", import.meta.url), quiet: true });
configurePassport();

const app = express();
const httpServer = http.createServer(app);

const MongoDBStore = connectMongo(session);

const store = new MongoDBStore({
  uri: process.env.MONGO_URI,
  collection: "sessions",
});

store.on("error", (err) => console.log(err));

app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false, // don't rewrite unchanged sessions on every request
    saveUninitialized: false, // don't store a session until the user logs in
    cookie: {
      maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
      httpOnly: true, // keeps the cookie out of reach of client-side JavaScript
    },
    store,
  })
);

app.use(passport.initialize());
app.use(passport.session());

const server = new ApolloServer({
  typeDefs: mergedTypeDefs,
  resolvers: mergedResolvers,
  // Lets in-flight requests finish before the server shuts down
  plugins: [ApolloServerPluginDrainHttpServer({ httpServer })],
});

// Must complete before expressMiddleware is attached
await server.start();

app.use(
  "/",
  cors({
    origin: "http://localhost:3000",
    credentials: true, // allow the browser to send the session cookie
  }),
  express.json(),
  expressMiddleware(server, {
    // Shared with every resolver as the third argument
    context: async ({ req, res }) => buildContext({ req, res }),
  })
);

await connectDB();

await new Promise((resolve) => httpServer.listen({ port: 4000 }, resolve));

console.log("🚀 Server ready at http://localhost:4000/");
