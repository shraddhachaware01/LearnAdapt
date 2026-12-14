import hljs from 'highlight.js';
import 'highlight.js/styles/vs2015.css';
import { useNavigate, useSearchParams } from 'react-router-dom';
import './Learn.css';

const lessons = {
  'promise-basics': {
    title: 'Promise Basics',
    level: 'Beginner',
    description:
      'A Promise is a JavaScript object that represents the eventual success or failure of an asynchronous operation.',
    topics: [
      'Why asynchronous operations are useful',
      'What a Promise represents',
      'How to create a Promise using new Promise()',
      'The difference between resolve() and reject()',
    ],
    example: `const myPromise = new Promise((resolve, reject) => {
  const success = true;

  if (success) {
    resolve("Operation completed!");
  } else {
    reject("Operation failed!");
  }
});

myPromise.then((message) => {
  console.log(message);
}).catch((error) => {
  console.log(error);
});`,
    practice: 'What does resolve() do in a Promise?',
    options: [
      'Marks the Promise as fulfilled with a value',
      'Always stops the JavaScript program',
      'Automatically retries a failed operation',
      'Converts a Promise into a normal function',
    ],
    answer: 0,
  },

  'promise-states': {
    title: 'Promise States',
    level: 'Beginner',
    description:
      'A Promise has three possible states: pending, fulfilled, and rejected.',
    topics: [
      'Pending: the operation has not settled yet',
      'Fulfilled: the operation completed successfully',
      'Rejected: the operation failed',
      'A settled Promise does not change to another state',
    ],
    example: `const result = new Promise((resolve) => {
  setTimeout(() => {
    resolve("Done!");
  }, 1000);
});

result.then((value) => console.log(value));`,
    practice: 'Which state means a Promise completed successfully?',
    options: ['Pending', 'Fulfilled', 'Rejected', 'Waiting'],
    answer: 1,
  },

  'then-catch': {
    title: 'Then & Catch',
    level: 'Beginner',
    description:
      'The then() method handles fulfillment, while catch() handles rejection in a Promise chain.',
    topics: [
      'Use then() to process a fulfilled value',
      'Use catch() to handle a rejection',
      'Return values to pass data through a chain',
      'Handle errors without hiding them',
    ],
    example: `Promise.resolve(10)
  .then((value) => {
    return value * 2;
  })
  .then((result) => {
    console.log(result); // 20
  })
  .catch((error) => {
    console.error(error);
  });`,
    practice: 'Which method is commonly used to handle Promise rejections?',
    options: ['start()', 'thenOnly()', 'catch()', 'repeat()'],
    answer: 2,
  },

  'async-await': {
    title: 'Async / Await',
    level: 'Beginner',
    description:
      'async and await let you write Promise-based asynchronous code in a more readable style.',
    topics: [
      'An async function returns a Promise',
      'await pauses the async function until a Promise settles',
      'Use try/catch for error handling',
      'await does not block the entire JavaScript thread',
    ],
    example: `function getMessage() {
  return Promise.resolve("Hello, learner!");
}

async function showMessage() {
  const message = await getMessage();
  console.log(message);
}

showMessage();`,
    practice: 'What does an async function return?',
    options: [
      'Always a string',
      'A Promise',
      'Only undefined',
      'A DOM element',
    ],
    answer: 1,
  },

  'error-handling': {
    title: 'Error Handling',
    level: 'Beginner',
    description:
      'Error handling helps your application respond safely when asynchronous operations fail.',
    topics: [
      'Use try/catch with async/await',
      'Use catch() in a Promise chain',
      'Understand rejected Promises',
      'Provide useful error messages',
    ],
    example: `async function loadData() {
  try {
    const data = await Promise.reject(
      new Error("Request failed")
    );
    console.log(data);
  } catch (error) {
    console.log("Could not load data:", error.message);
  }
}

loadData();`,
    practice: 'What is the purpose of a try/catch block?',
    options: [
      'To repeat a function forever',
      'To create a new Promise automatically',
      'To prevent every possible error',
      'To handle exceptions that occur in the try block',
    ],
    answer: 3,
  },
};

function Learn() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const concept = searchParams.get('concept') || 'promise-basics';
  const lesson = lessons[concept];

  if (!lesson) {
    return (
      <main className="learn-page">
        <section className="learn-card">
          <h1>Lesson not found</h1>
          <p>Please select a concept from your learning roadmap.</p>
          <button
            className="learn-primary-button"
            onClick={() => navigate('/dashboard')}
          >
            Back to Dashboard
          </button>
        </section>
      </main>
    );
  }

  function startPractice() {
    navigate(
      `/learn/practice?concept=${encodeURIComponent(concept)}`
    );
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(lesson.example);
      alert('Code copied successfully!');
    } catch (error) {
      alert('Unable to copy code.');
    }
  }

  return (
    <main className="learn-page">

      {/* Back Button */}
      <button
        className="learn-back-button"
        onClick={() => navigate('/dashboard')}
      >
        ← Back to Dashboard
      </button>

      {/* Lesson Header */}
      <section className="learn-header">
        <p className="learn-eyebrow">
          LEARNADAPT AI · PERSONALIZED LEARNING
        </p>

        <h1>{lesson.title}</h1>

        <span className="learn-level">
          {lesson.level}
        </span>

        <p className="learn-description">
          {lesson.description}
        </p>
      </section>

      {/* What You Will Learn */}
      <section className="learn-card">
        <h2>What You Will Learn</h2>

        <ul className="learn-list">
          {lesson.topics.map((topic) => (
            <li key={topic}>{topic}</li>
          ))}
        </ul>
      </section>

      {/* Code Example */}
      <section className="learn-card">
        <h2>Understand With Code</h2>

        <p>
          Read the example and notice how the Promise is handled.
        </p>

        <pre className="learn-code">
          <code>{lesson.example}</code>
        </pre>

        <div style={{ textAlign: 'center' }}>
          <button
            className="learn-secondary-button"
            onClick={copyCode}
          >
            📋 Copy Code
          </button>
        </div>
      </section>

      {/* Practice Section */}
      <section className="learn-card learn-practice">
        <h2>Check Your Understanding</h2>

        <p>{lesson.practice}</p>

        <button
          className="learn-primary-button"
          onClick={startPractice}
        >
          Start Practice →
        </button>
      </section>

    </main>
  );
}

export default Learn;
