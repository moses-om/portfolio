const MAX_CHAT_MESSAGES = 10;
const MAX_USER_MESSAGE_LENGTH = 2000;
const MAX_CONVERSATION_CHARACTERS = 8000;

function normalizeChatRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error('Request body must be a JSON object.');
  }

  let rawMessages;
  if (body.messages !== undefined) {
    if (!Array.isArray(body.messages)) {
      throw new Error('"messages" must be an array.');
    }
    rawMessages = body.messages.length > 0 ? body.messages : null;
  }

  if (!rawMessages && typeof body.message === 'string') {
    if (body.history !== undefined && !Array.isArray(body.history)) {
      throw new Error('"history" must be an array.');
    }
    rawMessages = [...(body.history || []), { role: 'user', content: body.message }];
  } else if (!rawMessages && body.message !== undefined) {
    throw new Error('"message" must be a string.');
  }

  if (!rawMessages || rawMessages.length === 0) {
    throw new Error('Invalid request. Provide a non-empty "messages" array or a "message" string.');
  }

  if (rawMessages.length > MAX_CHAT_MESSAGES) {
    throw new Error(`Conversation history exceeds the maximum allowed length of ${MAX_CHAT_MESSAGES} messages.`);
  }

  let totalCharacters = 0;
  const messages = rawMessages.map((message, index) => {
    if (!message || typeof message !== 'object' || Array.isArray(message)) {
      throw new Error(`Conversation message ${index + 1} must be an object.`);
    }

    if (!['user', 'assistant', 'model'].includes(message.role)) {
      throw new Error(`Conversation message ${index + 1} has an unsupported role.`);
    }

    const content = typeof message.content === 'string'
      ? message.content
      : (message.content === undefined && typeof message.text === 'string' ? message.text : null);
    if (content === null || !content.trim()) {
      throw new Error(`Conversation message ${index + 1} must contain non-empty string content.`);
    }

    totalCharacters += content.length;
    return {
      role: message.role === 'model' ? 'assistant' : message.role,
      content
    };
  });

  if (totalCharacters > MAX_CONVERSATION_CHARACTERS) {
    throw new Error(`Conversation exceeds the maximum allowed character limit of ${MAX_CONVERSATION_CHARACTERS.toLocaleString()} characters.`);
  }

  const lastMessage = messages[messages.length - 1];
  if (lastMessage.role !== 'user') {
    throw new Error('The final conversation message must be from the user.');
  }

  if (lastMessage.content.length > MAX_USER_MESSAGE_LENGTH) {
    throw new Error(`User message exceeds the maximum allowed length of ${MAX_USER_MESSAGE_LENGTH.toLocaleString()} characters.`);
  }

  const contents = messages.map(message => {
    let text = message.content;
    if (message.role === 'user' && !text.startsWith('[ANONYMOUS_WEB_VISITOR_PROMPT]')) {
      text = `[ANONYMOUS_WEB_VISITOR_PROMPT]: ${text}`;
    }
    return {
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text }]
    };
  });

  return {
    messages,
    contents,
    userQuery: lastMessage.content
  };
}

module.exports = {
  MAX_CHAT_MESSAGES,
  MAX_USER_MESSAGE_LENGTH,
  MAX_CONVERSATION_CHARACTERS,
  normalizeChatRequest
};
