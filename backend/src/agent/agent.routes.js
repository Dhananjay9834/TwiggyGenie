const { Router } = require('express');
const { z } = require('zod');
const authenticate = require('../middleware/authenticate');
const validateRequest = require('../middleware/validateRequest');
const { createAgentService } = require('./agentService');
const { connectMcpClient } = require('./mcpClient');
const { sanitizeToolTraceValue } = require('./toolTrace');

const router = Router();
const agent = createAgentService();
const chatSchema = z.object({
  conversationId: z.string().trim().min(1).max(100).optional(),
  message: z.string().trim().min(1).max(2000),
}).strict();

router.post(
  '/chat',
  authenticate,
  validateRequest(chatSchema),
  async (req, res, next) => {
    let mcpClient;
    const toolTrace = [];
    try {
      mcpClient = await connectMcpClient(req.accessToken);
      const toolActivity = {
        search_restaurants: 'Finding restaurants that fit your request',
        get_menu: 'Checking the restaurant menu',
        add_to_cart: 'Updating your cart',
        view_cart: 'Reviewing your cart',
        preview_order: 'Preparing a complete order preview',
        place_order: 'Placing your confirmed order',
        track_order: 'Checking order progress',
        cancel_order: 'Requesting order cancellation',
      };
      const callTool = async (name, args) => {
        const startedAt = Date.now();
        try {
          const response = await mcpClient.callTool(name, args);
          toolTrace.push({
            name,
            activity: toolActivity[name] || 'Working on your request',
            status: response.isError ? 'failure' : 'success',
            durationMs: Date.now() - startedAt,
            arguments: sanitizeToolTraceValue(args),
            result: sanitizeToolTraceValue(
              response.structuredContent ?? response.content ?? null,
            ),
          });
          return response;
        } catch (error) {
          toolTrace.push({
            name,
            activity: toolActivity[name] || 'Working on your request',
            status: 'failure',
            durationMs: Date.now() - startedAt,
            arguments: sanitizeToolTraceValue(args),
            result: { error: sanitizeToolTraceValue(error.message) },
          });
          throw error;
        }
      };
      const result = await agent.handleMessage({
        userId: req.user._id.toString(),
        profile: {
          city: req.user.city,
          diet: req.user.diet,
          allergens: req.user.allergens,
          defaultBudget: req.user.defaultBudget,
          address: req.user.address,
        },
        conversationId: res.locals.validatedBody.conversationId,
        message: res.locals.validatedBody.message,
        callTool,
      });
      return res.status(200).json({
        success: true,
        data: { ...result, toolTrace },
      });
    } catch (error) {
      res.locals.toolTrace = toolTrace;
      return next(error);
    } finally {
      if (mcpClient) await mcpClient.close();
    }
  },
);

module.exports = router;
