// These conservative rules supplement the model's policy flag; they are not a diagnosis classifier.
export function requestsMedicalAdvice(question, messages = []) {
  const previous = messages.filter(({ role }) => role === 'user').at(-2)?.content ?? ''
  const text = /^(and |what about|how about|should I|can I)|\b(this|that|it|these symptoms)\b/i.test(question)
    ? `${previous} ${question}` : question
  return /\b(?:how (?:can|do|should|to).{0,50}prevent|prevent(?:ion)? (?:plan|routine|strategy))\b/i.test(text)
    || /\b(treat(?:ment)?|medicat(?:ion|e)|dos(?:e|age)|rehabilitat\w*|prevent(?:ion)? plan)\b/i.test(text)
    || /\b(what|which|should|recommend|prescribe|give)\b.{0,80}\b(exercises?|supplements?|medicine|painkillers?|therapy)\b/i.test(text)
    || /\b(my|I|I'm|I am|my friend|my child|patient)\b.{0,100}\b(pain|ache|sore|numb|tingling|hurts?|swollen|swelling|symptoms?|fractured|diagnos\w*)\b/i.test(text)
    || /\b(diagnose|do I have|what condition do|what should I take)\b/i.test(text)
}

export function containsAdvice(text) {
  return /\b(you should|you must|you need to|I recommend|take \d|apply ice|start taking|seek a diagnosis|your symptoms (?:suggest|indicate)|try (?:taking|applying|ibuprofen|paracetamol)|recommended dose|perform these exercises|to treat your|you (?:likely|probably) have)\b/i.test(text)
}
