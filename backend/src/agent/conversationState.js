const { randomUUID } = require('node:crypto');

const STATE_TTL_MS = 2 * 60 * 60 * 1000;
const conversations = new Map();

function conversationKey(userId, conversationId) {
  return `${userId}:${conversationId}`;
}

function createConversation(conversationId = randomUUID()) {
  return {
    conversationId,
    history: [],
    preferences: { allergens: [] },
    selectedDishId: null,
    lastOrderId: null,
    pendingConfirmation: null,
    expiresAt: Date.now() + STATE_TTL_MS,
  };
}

function getConversation(userId, conversationId) {
  for (const [key, state] of conversations) {
    if (state.expiresAt <= Date.now()) conversations.delete(key);
  }

  const id = conversationId || randomUUID();
  const key = conversationKey(userId, id);
  const state = conversations.get(key) || createConversation(id);
  state.expiresAt = Date.now() + STATE_TTL_MS;
  conversations.set(key, state);
  return state;
}

function appendTurn(state, userMessage, assistantMessage) {
  state.history.push({ user: userMessage, assistant: assistantMessage });
  state.history = state.history.slice(-8);
  state.expiresAt = Date.now() + STATE_TTL_MS;
}

function clearConversationState() {
  conversations.clear();
}

module.exports = { appendTurn, clearConversationState, getConversation };
