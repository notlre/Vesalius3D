// These conservative rules supplement the model's policy flag; they are not a diagnosis classifier.
export function requestsMedicalAdvice(question) {
  const text = question
  return /\b(?:how (?:can|do|should|to).{0,50}prevent|prevent(?:ion)? (?:plan|routine|strategy))\b/i.test(text)
    || /\b(treat(?:ment)?|medicat(?:ion|e)|dos(?:e|age)|rehabilitat\w*|prevent(?:ion)? plan)\b/i.test(text)
    || /\b(what|which|should|recommend|prescribe|give)\b.{0,80}\b(exercises?|supplements?|medicine|painkillers?|therapy)\b/i.test(text)
    || /\b(my|my friend|my child|patient)\b.{0,100}\b(pain|ache|sore|numb|tingling|hurts?|swollen|swelling|symptoms?|fractured|diagnos\w*)\b/i.test(text)
    || /\b(?:I'm|I am|I (?:have|feel|get|got|experience|experiencing|suffer|think I have|broke|fractured|hurt|injured))\b.{0,80}\b(pain|ache|sore|numb|tingling|hurts?|swollen|swelling|symptoms?|fractured|diagnos\w*)\b/i.test(text)
    || /\b(diagnose|do I have|what condition do|what should I take)\b/i.test(text)
}

export function containsAdvice(text) {
  return /\b(you should|you must|you need to|I recommend|take \d|apply ice|start taking|seek a diagnosis|your symptoms (?:suggest|indicate)|try (?:taking|applying|ibuprofen|paracetamol)|recommended dose|perform these exercises|to treat your|you (?:likely|probably) have)\b/i.test(text)
}
