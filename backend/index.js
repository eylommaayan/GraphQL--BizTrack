import express from "express";
import http from "http";
import cors from "cors";

import { ApolloServer } from "@apollo/server";
import { expressMiddleware } from "@as-integrations/express5";
import { ApolloServerPluginDrainHttpServer } from "@apollo/server/plugin/drainHttpServer";

import mergedResolvers from "./resolvers/index.js";
import mergedTypeDefs from "./typeDefs/index.js";

const app = express();
const httpServer = http.createServer(app);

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
  cors(),
  express.json(),
  expressMiddleware(server, {
    // Shared with every resolver as the third argument
    context: async ({ req }) => ({ req }),
  })
);

await new Promise((resolve) => httpServer.listen({ port: 4000 }, resolve));

console.log("🚀 Server ready at http://localhost:4000/");
