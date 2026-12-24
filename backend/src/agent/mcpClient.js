const { TOOL_NAMES } = require('./toolSelection');

async function connectMcpClient(token, url = process.env.TWIGGY_MCP_URL || `http://127.0.0.1:${process.env.PORT || 5000}/mcp`) {
  const { Client, StreamableHTTPClientTransport } = await import('@modelcontextprotocol/client');
  const client = new Client({ name: 'twiggy-genie-agent', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(url), {
    authProvider: { token: async () => token },
  });
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    const available = new Set(tools.map(({ name }) => name));
    const missing = TOOL_NAMES.filter((name) => !available.has(name));
    if (missing.length) {
      throw new Error(`Twiggy MCP server is missing required tools: ${missing.join(', ')}`);
    }
    return {
      callTool: (name, args) => client.callTool({ name, arguments: args }),
      close: () => client.close(),
    };
  } catch (error) {
    await client.close().catch(() => {});
    throw error;
  }
}

module.exports = { connectMcpClient };
