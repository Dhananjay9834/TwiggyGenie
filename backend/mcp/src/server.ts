import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { createMcpExpressApp, requireBearerAuth } from '@modelcontextprotocol/express';
import {
  toNodeHandler,
  type NodeIncomingMessageLike,
  type NodeServerResponseLike,
} from '@modelcontextprotocol/node';
import { z } from 'zod';
import { tokenVerifier } from './auth.js';
import { createMcpServer } from './tools.js';

const require = createRequire(import.meta.url);
const { connectToDatabase } = require('../../src/config/database.js') as {
  connectToDatabase(): Promise<unknown>;
};
const orderStatusSimulator = require('../../src/services/orderStatusSimulator.service.js') as {
  resumePendingOrders(): Promise<void>;
  stopAllOrderProgress(): void;
};

const configSchema = z.object({
  MCP_HOST: z.string().min(1).default('127.0.0.1'),
  MCP_PORT: z.coerce.number().int().min(1).max(65535).default(5001),
  MCP_ALLOWED_HOSTS: z.string().optional(),
  MCP_ALLOWED_ORIGINS: z.string().optional(),
});

function readConfig() {
  const config = configSchema.parse(process.env);
  const allowedHosts = config.MCP_ALLOWED_HOSTS?.split(',').map((host) => host.trim()).filter(Boolean);
  const isLoopback = ['127.0.0.1', 'localhost', '::1'].includes(config.MCP_HOST);
  if (!isLoopback && !allowedHosts?.length) {
    throw new Error('MCP_ALLOWED_HOSTS must be set when MCP_HOST is not a loopback address');
  }

  return {
    host: config.MCP_HOST,
    port: config.MCP_PORT,
    allowedHosts,
    allowedOrigins: config.MCP_ALLOWED_ORIGINS
      ?.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}

export function createMcpApp() {
  const config = readConfig();
  const app = createMcpExpressApp({
    host: config.host,
    ...(config.allowedHosts ? { allowedHosts: config.allowedHosts } : {}),
    ...(config.allowedOrigins ? { allowedOrigins: config.allowedOrigins } : {}),
  });
  const handler = createMcpHandler(createMcpServer);
  const nodeHandler = toNodeHandler(handler);

  app.all(
    '/mcp',
    requireBearerAuth({ verifier: tokenVerifier }),
    (
      request: NodeIncomingMessageLike & { body?: unknown },
      response: NodeServerResponseLike,
    ) => {
      return nodeHandler(request, response, request.body);
    },
  );
  return app;
}

export async function startMcpServer() {
  const config = readConfig();
  await connectToDatabase();
  await orderStatusSimulator.resumePendingOrders();
  const app = createMcpApp();
  const server = app.listen(config.port, config.host, () => {
    console.info(`Twiggy Genie MCP server listening at http://${config.host}:${config.port}/mcp`);
  });

  const shutdown = (signal: string) => {
    console.info(`${signal} received; shutting down MCP server`);
    orderStatusSimulator.stopAllOrderProgress();
    server.close((error?: Error) => {
      if (error) {
        console.error('MCP HTTP server shutdown failed', error);
        process.exitCode = 1;
      }
      const mongoose = require('mongoose') as { disconnect(): Promise<void> };
      void mongoose.disconnect();
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  return server;
}

const invokedPath = process.argv[1];
if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) {
  startMcpServer().catch((error: unknown) => {
    console.error('Failed to start Twiggy Genie MCP server', error);
    process.exitCode = 1;
  });
}
