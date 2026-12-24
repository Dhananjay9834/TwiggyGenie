const TOOL_NAMES = Object.freeze([
  'search_restaurants',
  'get_menu',
  'add_to_cart',
  'view_cart',
  'preview_order',
  'place_order',
  'track_order',
  'cancel_order',
]);
const { sanitizeToolTraceValue } = require('./toolTrace');

function toolErrorMessage(response) {
  return response.content?.map((item) => item.text || '').join('\n') || 'MCP tool call failed';
}

async function invokeTool(callTool, name, args = {}, logger = console) {
  if (!TOOL_NAMES.includes(name)) throw new Error(`Unsupported MCP tool: ${name}`);
  const startedAt = Date.now();
  try {
    const response = await callTool(name, args);
    if (response.isError) throw new Error(toolErrorMessage(response));
    const result = response.structuredContent;
    if (result === undefined) throw new Error(`${name} returned no structured content`);
    logger.info(JSON.stringify({
      event: 'agent_mcp_tool',
      tool: name,
      arguments: sanitizeToolTraceValue(args),
      status: 'success',
      latencyMs: Date.now() - startedAt,
    }));
    return result;
  } catch (error) {
    logger.error(JSON.stringify({
      event: 'agent_mcp_tool',
      tool: name,
      arguments: sanitizeToolTraceValue(args),
      status: 'error',
      latencyMs: Date.now() - startedAt,
      error: error.message,
    }));
    throw error;
  }
}

module.exports = { TOOL_NAMES, invokeTool };
