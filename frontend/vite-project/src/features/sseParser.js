// Incremental Server-Sent Events parser: feed it text as it arrives.
export function createSseParser(onEvent) {
  let buffer = ''
  return (chunk) => {
    buffer += chunk
    const blocks = buffer.split('\n\n')
    buffer = blocks.pop() // the last piece may be incomplete
    for (const block of blocks) {
      const event = /^event: (.*)$/m.exec(block)?.[1]
      const data = /^data: (.*)$/m.exec(block)?.[1]
      if (event && data) onEvent(event, JSON.parse(data))
    }
  }
}
