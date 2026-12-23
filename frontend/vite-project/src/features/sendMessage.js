import { createSseParser } from './sseParser'

// Calls onEvent for every server event. Throws if the request fails or ends early.
async function sendMessage(payload, onEvent) {
  const response = await fetch(`${import.meta.env.VITE_SERVER_URL}/api/agent/chat`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(response.status === 401 ? 'Your session expired. Please log in again.' : body.message || 'Request failed')
  }

  let finished = false
  const feed = createSseParser((event, data) => {
    if (event === 'error') throw new Error(data.message)
    if (event === 'done') finished = true
    onEvent(event, data)
  })
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    feed(decoder.decode(value, { stream: true }))
  }
  if (!finished) throw new Error('The connection closed before the reply finished.')
}

export default sendMessage
