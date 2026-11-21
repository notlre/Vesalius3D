import { createNotesHandlers } from './_lib/notes.js'

export const handleNotes = (request, options) => createNotesHandlers(options).collection(request)

export default { fetch: handleNotes }
