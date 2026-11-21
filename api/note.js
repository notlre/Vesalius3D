import { createNotesHandlers } from './_lib/notes.js'

export const handleNote = (request, options) => createNotesHandlers(options).item(request)

export default { fetch: handleNote }
