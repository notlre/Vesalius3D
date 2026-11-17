export function chatHistory(messages, selectionKey) {
  const lastChange = messages.findLastIndex((message) => message.selectionKey !== selectionKey)
  return messages.slice(lastChange + 1).filter((message) => message.complete)
    .map(({ role, content }) => ({ role, content }))
}
