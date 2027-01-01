// Diagnostic question bank — SERVER SIDE ONLY (moved 2027-01-01).
// Correct answers and explanations must never ship to the browser:
// the frontend receives questions without them from
// GET /api/quiz/diagnostic and the backend scores submissions.
// 30 questions, 6 per concept; a diagnostic draws 3 per concept.

const questions = [
  // Promise basics
  {
    id: 1,
    question: "What does a Promise represent in JavaScript?",
    options: ["A future result", "A CSS style", "An HTML element", "A loop"],
    correctAnswer: "A future result",
    concept: "promise-basics",
    difficulty: "easy",
    gapType: "conceptual",
    skill: "understanding-promises"
  },
  {
    id: 2,
    question: "Which method handles a fulfilled Promise?",
    options: [".then()", ".catch()", ".push()", ".map()"],
    correctAnswer: ".then()",
    concept: "promise-basics",
    difficulty: "easy",
    gapType: "conceptual",
    skill: "promise-then-method"
  },
  {
    id: 3,
    question: "Which method handles a rejected Promise?",
    options: [".map()", ".catch()", ".join()", ".shift()"],
    correctAnswer: ".catch()",
    concept: "promise-basics",
    difficulty: "easy",
    gapType: "conceptual",
    skill: "promise-catch-method"
  },

  // Promise states
  {
    id: 4,
    question: "Which are the three states of a Promise?",
    options: [
      "Pending, fulfilled, rejected",
      "Start, run, stop",
      "Open, closed, saved",
      "True, false, null"
    ],
    correctAnswer: "Pending, fulfilled, rejected",
    concept: "promise-states",
    difficulty: "medium",
    gapType: "conceptual",
    skill: "promise-states"
  },
  {
    id: 5,
    question: "What is the initial state of a new Promise?",
    options: ["Fulfilled", "Rejected", "Pending", "Completed"],
    correctAnswer: "Pending",
    concept: "promise-states",
    difficulty: "easy",
    gapType: "conceptual",
    skill: "initial-promise-state"
  },
  {
    id: 6,
    question: "Can a settled Promise change its state again?",
    options: ["Always", "Only twice", "Never", "Only after a timeout"],
    correctAnswer: "Never",
    concept: "promise-states",
    difficulty: "medium",
    gapType: "logical",
    skill: "promise-state-transitions"
  },

  // then and catch
  {
    id: 7,
    question: "What does .finally() do in a Promise chain?",
    options: [
      "Runs its callback whether the Promise fulfills or rejects",
      "Runs its callback only when the Promise fulfills",
      "Cancels the Promise",
      "Turns a rejection into a fulfillment"
    ],
    correctAnswer:
      "Runs its callback whether the Promise fulfills or rejects",
    explanation:
      ".finally() runs cleanup code after the Promise settles, whichever way it settled. It does not receive the fulfillment value or the rejection reason.",
    concept: "then-catch",
    difficulty: "medium",
    gapType: "conceptual",
    skill: "finally-method"
  },
  {
    id: 8,
    question: "Which method is commonly used to handle Promise rejection?",
    options: [".map()", ".catch()", ".filter()", ".slice()"],
    correctAnswer: ".catch()",
    concept: "then-catch",
    difficulty: "easy",
    gapType: "conceptual",
    skill: "catch-method"
  },
  {
    id: 9,
    question: "What does a .then() callback receive when its Promise fulfills?",
    options: [
      "The fulfillment value",
      "The CSS stylesheet",
      "The HTML document",
      "The function name"
    ],
    correctAnswer: "The fulfillment value",
    concept: "then-catch",
    difficulty: "medium",
    gapType: "logical",
    skill: "promise-fulfillment-value"
  },

  // Async / await
  {
    id: 10,
    question: "Which keyword declares an asynchronous function?",
    options: ["async", "await", "defer", "promise"],
    correctAnswer: "async",
    concept: "async-await",
    difficulty: "easy",
    gapType: "conceptual",
    skill: "async-keyword"
  },
  {
    id: 11,
    question: "What does await do inside an async function?",
    options: [
      "Waits for a Promise's result before continuing that function",
      "Stops the entire browser permanently",
      "Creates a new HTML element",
      "Deletes the Promise"
    ],
    correctAnswer: "Waits for a Promise's result before continuing that function",
    concept: "async-await",
    difficulty: "medium",
    gapType: "logical",
    skill: "await-execution"
  },
  {
    id: 12,
    question: "What does an async function return?",
    options: ["A Promise", "A CSS rule", "An HTML tag", "A loop"],
    correctAnswer: "A Promise",
    concept: "async-await",
    difficulty: "medium",
    gapType: "application",
    skill: "async-function-return"
  },

  // Error handling
  {
    id: 13,
    question: "Which statement is commonly used to handle exceptions?",
    options: ["try...catch", "if...else only", "for...of", "switch only"],
    correctAnswer: "try...catch",
    concept: "error-handling",
    difficulty: "easy",
    gapType: "conceptual",
    skill: "try-catch-basics"
  },
  {
    id: 14,
    question: "Where does the catch block handle an exception thrown in a try block?",
    options: [
      "In the catch block",
      "In the options array",
      "In the question ID",
      "In a CSS selector"
    ],
    correctAnswer: "In the catch block",
    concept: "error-handling",
    difficulty: "medium",
    gapType: "logical",
    skill: "exception-flow"
  },
  {
    id: 15,
    question: "Which method can handle a rejected Promise in a Promise chain?",
    options: [".catch()", ".push()", ".join()", ".sort()"],
    correctAnswer: ".catch()",
    concept: "error-handling",
    difficulty: "medium",
    gapType: "application",
    skill: "promise-error-handling"
  }  ,
  // --- Question bank expansion (2026-12-30): 6 per concept, quiz draws 3 ---
  {
    id: 16,
    question: "Which call creates a Promise that is already fulfilled with a value?",
    options: ["Promise.resolve(value)", "Promise.pending(value)", "Promise.done(value)", "Promise.finish(value)"],
    correctAnswer: "Promise.resolve(value)",
    explanation: "Promise.resolve(value) returns a Promise already fulfilled with that value.",
    concept: "promise-basics",
    difficulty: "medium",
    gapType: "conceptual",
    skill: "promise-resolve"
  },
  {
    id: 17,
    question: "Which two functions does the Promise executor receive?",
    options: ["resolve and reject", "then and catch", "start and stop", "open and close"],
    correctAnswer: "resolve and reject",
    explanation: "new Promise((resolve, reject) => { ... }) — call resolve for success, reject for failure.",
    concept: "promise-basics",
    difficulty: "medium",
    gapType: "conceptual",
    skill: "promise-executor"
  },
  {
    id: 18,
    question: "When is the Promise executor function called?",
    options: ["Immediately, when the Promise is created", "Only after .then() is attached", "After a one-second delay", "When the page reloads"],
    correctAnswer: "Immediately, when the Promise is created",
    explanation: "The executor runs synchronously during new Promise(...); the async work it starts may finish later.",
    concept: "promise-basics",
    difficulty: "medium",
    gapType: "logical",
    skill: "executor-timing"
  },
  {
    id: 19,
    question: "What does the fulfilled state mean?",
    options: ["The operation completed successfully and produced a value", "The operation is still running", "The operation failed with an error", "The Promise was cancelled"],
    correctAnswer: "The operation completed successfully and produced a value",
    explanation: "Fulfilled means success; the produced value is passed to .then() callbacks.",
    concept: "promise-states",
    difficulty: "easy",
    gapType: "conceptual",
    skill: "fulfilled-meaning"
  },
  {
    id: 20,
    question: "What does the rejected state mean?",
    options: ["The operation failed and produced a reason (usually an error)", "The operation finished with no value", "The Promise is waiting for .then()", "The Promise restarted"],
    correctAnswer: "The operation failed and produced a reason (usually an error)",
    explanation: "Rejected means failure; the reason is passed to .catch() callbacks.",
    concept: "promise-states",
    difficulty: "easy",
    gapType: "conceptual",
    skill: "rejected-meaning"
  },
  {
    id: 21,
    question: "When is a Promise called settled?",
    options: ["When it is fulfilled or rejected", "When it is created", "When .then() is attached", "When the browser tab closes"],
    correctAnswer: "When it is fulfilled or rejected",
    explanation: "Settled means no longer pending: it has either fulfilled or rejected, and will not change again.",
    concept: "promise-states",
    difficulty: "medium",
    gapType: "conceptual",
    skill: "settled-meaning"
  },
  {
    id: 22,
    question: "What does .then() return?",
    options: ["A new Promise", "The original value only", "undefined always", "An array of results"],
    correctAnswer: "A new Promise",
    explanation: ".then() returns a new Promise, which is what makes chaining possible.",
    concept: "then-catch",
    difficulty: "medium",
    gapType: "conceptual",
    skill: "then-returns-promise"
  },
  {
    id: 23,
    question: "In a chain, what does the next .then() receive?",
    options: ["The value returned by the previous .then() callback", "The original Promise object", "Nothing, always undefined", "The CSS class of the page"],
    correctAnswer: "The value returned by the previous .then() callback",
    explanation: "Each .then() callback's return value becomes the fulfillment value for the next link in the chain.",
    concept: "then-catch",
    difficulty: "medium",
    gapType: "logical",
    skill: "then-chaining-value"
  },
  {
    id: 24,
    question: "What happens if a .then() callback throws an error?",
    options: ["The Promise returned by .then() rejects, so a later .catch() can handle it", "The error is silently ignored", "The whole chain restarts", "The Promise becomes pending forever"],
    correctAnswer: "The Promise returned by .then() rejects, so a later .catch() can handle it",
    explanation: "Throwing inside .then() rejects the new Promise it returned; the next .catch() in the chain receives the error.",
    concept: "then-catch",
    difficulty: "medium",
    gapType: "logical",
    skill: "then-throw-rejects"
  },
  {
    id: 25,
    question: "If an awaited Promise rejects and nothing catches it, what does the async function return?",
    options: ["A rejected Promise", "A fulfilled Promise with undefined", "No value at all", "A pending Promise forever"],
    correctAnswer: "A rejected Promise",
    explanation: "An uncaught rejection inside an async function makes the Promise it returns reject with that reason.",
    concept: "async-await",
    difficulty: "medium",
    gapType: "logical",
    skill: "await-rejection"
  },
  {
    id: 26,
    question: "How do you handle a rejected awaited Promise inside an async function?",
    options: ["Wrap the await in try...catch", "Add a .finally() to the function name", "Use a for loop around it", "It cannot be handled"],
    correctAnswer: "Wrap the await in try...catch",
    explanation: "try { await promise; } catch (error) { ... } catches the rejection reason like a thrown error.",
    concept: "async-await",
    difficulty: "medium",
    gapType: "application",
    skill: "await-try-catch"
  },
  {
    id: 27,
    question: "An async function with no return statement resolves to what value?",
    options: ["undefined", "null", "0", "An empty array"],
    correctAnswer: "undefined",
    explanation: "Like a normal function with no return, it produces undefined — wrapped in a fulfilled Promise.",
    concept: "async-await",
    difficulty: "medium",
    gapType: "logical",
    skill: "async-no-return"
  },
  {
    id: 28,
    question: "What does throw new Error('Something failed') do?",
    options: ["Throws an Error object that a catch block can receive", "Prints a message and continues normally", "Creates a fulfilled Promise", "Stops the browser tab"],
    correctAnswer: "Throws an Error object that a catch block can receive",
    explanation: "throw raises the value immediately; execution jumps to the nearest enclosing catch.",
    concept: "error-handling",
    difficulty: "medium",
    gapType: "conceptual",
    skill: "throw-error"
  },
  {
    id: 29,
    question: "When does the finally block in try...catch...finally run?",
    options: ["Whether the try block succeeded or threw an error", "Only when an error was thrown", "Only when there was no error", "Before the try block"],
    correctAnswer: "Whether the try block succeeded or threw an error",
    explanation: "finally is for cleanup: it runs after try/catch either way.",
    concept: "error-handling",
    difficulty: "medium",
    gapType: "conceptual",
    skill: "finally-block"
  },
  {
    id: 30,
    question: "What does the catch parameter contain?",
    options: ["The value that was thrown (usually an Error)", "The line number only", "The function that threw", "Nothing, it is always empty"],
    correctAnswer: "The value that was thrown (usually an Error)",
    explanation: "catch (error) receives exactly what was thrown, so error.message describes the failure.",
    concept: "error-handling",
    difficulty: "easy",
    gapType: "conceptual",
    skill: "catch-parameter"
  }

];

module.exports = { questions };
