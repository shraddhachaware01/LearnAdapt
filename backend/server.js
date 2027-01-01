// ============================================
// LEARNADAPT AI - COMPLETE BACKEND SERVER
// ============================================

// Load environment variables first
require('dotenv').config({
  path: require('path').join(__dirname, '.env'),
});

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const QuizResult = require('./models/QuizResult');
const PracticeResult = require('./models/PracticeResult');
const ChatConversation = require('./models/ChatConversation');
const { answerQuestion, listTopics } = require('./rag');
const { createRateLimiter } = require('./rateLimit');
const { parseTrustProxy } = require('./proxyConfig');
const {
  drawDiagnostic,
  toPublicQuestion,
  checkAnswer,
  scoreAttempt,
} = require('./quizEngine');

const app = express();

// Behind Render's proxy, req.ip must be the real client address or
// every visitor shares one per-IP rate-limit bucket. Trust exactly
// one hop on Render (or when TRUST_PROXY_HEADERS says so); see
// backend/proxyConfig.js. Never trust all hops: clients could then
// spoof X-Forwarded-For to dodge the limits.
app.set('trust proxy', parseTrustProxy());

const PORT = process.env.PORT || 5001;

const PYTHON_AI_URL = (
  process.env.PYTHON_AI_URL || 'http://127.0.0.1:8001'
).replace(/\/+$/, '');

// Shared secret for backend -> AI service calls. Safe rollout: when
// AI_SERVICE_SECRET is unset the header is simply not sent and the AI
// service behaves as before. To turn the lock ON, set the SAME
// AI_SERVICE_SECRET value in Render for BOTH the backend and the
// AI service, then redeploy both.
const AI_SERVICE_SECRET = process.env.AI_SERVICE_SECRET || '';

function aiServiceHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (AI_SERVICE_SECRET) {
    headers['x-ai-service-secret'] = AI_SERVICE_SECRET;
  }
  return headers;
}

if (!AI_SERVICE_SECRET) {
  console.warn(
    'AI_SERVICE_SECRET is not set: AI service lock is OFF (safe-rollout mode).'
  );
}

// Rate limits (in-memory, per instance, reset on restart; see
// backend/rateLimit.js). Per-IP limits rely on the trust-proxy
// setting above so each visitor gets their own bucket on Render.
const registerLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: 'Too many registration attempts. Please try again later.',
});
const loginLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 30,
  message: 'Too many login attempts. Please try again later.',
});
const chatLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 30,
  message: 'Too many AI Tutor messages. Please try again later.',
});
const quizLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 300,
  message: 'Too many quiz requests. Please try again later.',
});
const ragLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 60,
  message: 'Too many notes questions. Please try again later.',
});

// ============================================
// CORS CONFIGURATION
// ============================================

const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://localhost:5176',
  'http://localhost:5177',
  ...(process.env.FRONTEND_URL || '')
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean),
]);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }

      console.error('Blocked CORS origin:', origin);
      return callback(new Error(`Not allowed by CORS: ${origin}`));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '10mb' }));

// ============================================
// JWT AUTHENTICATION MIDDLEWARE
// ============================================

const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. Please log in.',
      });
    }

    const token = authHeader.split(' ')[1];

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const user = await User.findById(decoded.userId)
      .select('_id name email');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found. Please log in again.',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token. Please log in again.',
    });
  }
};

// ============================================
// HOME AND HEALTH ROUTES
// ============================================

app.get('/', (req, res) => {
  res.send('LearnAdapt AI backend is running! 💜');
});

app.get('/api', (req, res) => {
  res.json({
    project: 'LearnAdapt AI',
    description: 'An adaptive learning platform',
    status: 'Backend is running',
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'LearnAdapt AI API is working!',
  });
});

// ============================================
// STUDENT REGISTRATION
// ============================================

app.post('/api/auth/register', registerLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least 8 characters.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
    });

    return res.status(201).json({
      success: true,
      message: 'Registration successful!',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);

    return res.status(500).json({
      success: false,
      message: 'Registration failed.',
    });
  }
});

// ============================================
// STUDENT LOGIN
// ============================================

app.post('/api/auth/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    return res.status(200).json({
      success: true,
      message: 'Login successful!',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('Login error:', error);

    return res.status(500).json({
      success: false,
      message: 'Login failed.',
    });
  }
});

// ============================================
// GET LOGGED-IN STUDENT DETAILS
// ============================================

app.get('/api/auth/me', authenticateToken, (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
    },
  });
});


// ============================================
// DIAGNOSTIC QUIZ (server-side bank + scoring)
// ============================================
// The question bank and correct answers live only on the server
// (backend/quizBank.js). The browser receives questions without
// answers, gets instant feedback per answered question, and the
// final score is computed and saved here from submitted options —
// a browser can no longer read answers from the bundle or claim a
// score it did not earn.

app.get('/api/quiz/diagnostic', authenticateToken, quizLimiter, (req, res) => {
  const questions = drawDiagnostic(3).map(toPublicQuestion);
  return res.status(200).json({
    success: true,
    totalQuestions: questions.length,
    questions,
  });
});

app.post(
  '/api/quiz/diagnostic/check',
  authenticateToken,
  quizLimiter,
  (req, res) => {
    const { questionId, selectedAnswer } = req.body || {};
    if (!Number.isInteger(questionId) || typeof selectedAnswer !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'questionId and selectedAnswer are required.',
      });
    }
    const feedback = checkAnswer(questionId, selectedAnswer);
    if (!feedback) {
      return res.status(400).json({
        success: false,
        message: 'Unknown question or invalid option.',
      });
    }
    return res.status(200).json({ success: true, feedback });
  }
);

app.post(
  '/api/quiz/diagnostic/submit',
  authenticateToken,
  quizLimiter,
  async (req, res) => {
    try {
      const scored = scoreAttempt(req.body?.answers);
      if (!scored || scored.totalQuestions !== 15) {
        return res.status(400).json({
          success: false,
          message: 'Submit exactly the 15 diagnostic answers.',
        });
      }
      const savedResult = await new QuizResult({
        userId: req.user._id,
        score: scored.score,
        totalQuestions: scored.totalQuestions,
        percentage: scored.percentage,
        conceptScores: scored.conceptPercentages,
        learningLevel: scored.learningLevel,
        weakConcepts: scored.weakConcepts,
        roadmap: scored.roadmap,
      }).save();
      return res.status(201).json({
        success: true,
        message: 'Quiz scored and saved successfully!',
        data: { ...scored, savedId: savedResult._id },
      });
    } catch (error) {
      console.error('Diagnostic submit error:', error);
      return res.status(500).json({
        success: false,
        message: 'Could not score quiz.',
      });
    }
  }
);

// ============================================
// SAVE DIAGNOSTIC QUIZ RESULT (deprecated)
// ============================================

app.post('/api/quiz-results', authenticateToken, (req, res) => {
  // Deprecated 2027-01-01: this route saved whatever score the
  // browser claimed. Scoring now happens server-side in
  // POST /api/quiz/diagnostic/submit.
  return res.status(410).json({
    success: false,
    message:
      'This endpoint is retired. Submit answers to /api/quiz/diagnostic/submit.',
  });
});

// ============================================
// GET STUDENT QUIZ RESULTS
// ============================================

app.get(
  '/api/quiz-results',
  authenticateToken,
  async (req, res) => {
    try {
      const results = await QuizResult.find({
        userId: req.user._id,
      }).sort({ createdAt: -1 });

      return res.status(200).json({
        success: true,
        count: results.length,
        data: results,
      });
    } catch (error) {
      console.error('Retrieve quiz results error:', error);

      return res.status(500).json({
        success: false,
        message: 'Could not retrieve quiz results.',
      });
    }
  }
);

// ============================================
// ALLOWED PRACTICE CONCEPTS
// ============================================

const validPracticeConcepts = [
  'promise-basics',
  'promise-states',
  'then-catch',
  'async-await',
  'error-handling',
];

const validDifficulties = ['easy', 'medium', 'hard'];

const validGapTypes = [
  'conceptual',
  'logical',
  'application',
];

// ============================================
// SAVE PRACTICE RESULT
// ============================================

app.post(
  '/api/practice-results',
  authenticateToken,
  async (req, res) => {
    try {
      const {
        concept,
        score,
        totalQuestions,
        percentage,
        answers,
      } = req.body;

      if (
        !validPracticeConcepts.includes(concept) ||
        !Number.isInteger(score) ||
        !Number.isInteger(totalQuestions) ||
        totalQuestions < 1 ||
        score < 0 ||
        score > totalQuestions ||
        !Array.isArray(answers) ||
        answers.length !== totalQuestions ||
        !answers.every((answer) =>
          Number.isInteger(answer.questionIndex) &&
          answer.questionIndex >= 0 &&
          answer.questionIndex < totalQuestions &&
          Number.isInteger(answer.selectedAnswer) &&
          answer.selectedAnswer >= 0 &&
          typeof answer.correct === 'boolean' &&
          Number.isFinite(answer.timeTakenSeconds) &&
          answer.timeTakenSeconds >= 0 &&
          validDifficulties.includes(answer.difficulty) &&
          validGapTypes.includes(answer.gapType) &&
          typeof answer.skill === 'string' &&
          answer.skill.trim().length > 0
        )
      ) {
        return res.status(400).json({
          success: false,
          message: 'Invalid practice result data.',
        });
      }

      const actualScore = answers.filter(
        (answer) => answer.correct
      ).length;

      const calculatedPercentage = Math.round(
        (actualScore / totalQuestions) * 100
      );

      if (
        actualScore !== score ||
        percentage !== calculatedPercentage
      ) {
        return res.status(400).json({
          success: false,
          message: 'Score or percentage does not match the answers.',
        });
      }

      const savedResult = await new PracticeResult({
        userId: req.user._id,
        concept,
        score,
        totalQuestions,
        percentage: calculatedPercentage,
        answers,
      }).save();

      return res.status(201).json({
        success: true,
        message: 'Practice result saved successfully!',
        data: savedResult,
      });
    } catch (error) {
      console.error('Save practice result error:', error);

      return res.status(500).json({
        success: false,
        message: 'Could not save practice result.',
      });
    }
  }
);

// ============================================
// GET STUDENT PRACTICE RESULTS
// ============================================

app.get(
  '/api/practice-results',
  authenticateToken,
  async (req, res) => {
    try {
      const results = await PracticeResult.find({
        userId: req.user._id,
      }).sort({ createdAt: -1 });

      return res.status(200).json({
        success: true,
        count: results.length,
        data: results,
      });
    } catch (error) {
      console.error('Retrieve practice results error:', error);

      return res.status(500).json({
        success: false,
        message: 'Could not retrieve practice results.',
      });
    }
  }
);

// ============================================
// PYTHON AI PERFORMANCE ANALYSIS
// ============================================

app.post(
  '/api/analyze-performance',
  authenticateToken,
  async (req, res) => {
    try {
      const response = await fetch(
        `${PYTHON_AI_URL}/analyze`,
        {
          method: 'POST',
          headers: aiServiceHeaders(),
          body: JSON.stringify(req.body),
        }
      );

      const responseText = await response.text();

      let result;

      try {
        result = JSON.parse(responseText);
      } catch {
        console.error('Invalid Python AI response:', responseText);

        return res.status(502).json({
          success: false,
          message: 'Python AI returned an invalid response.',
        });
      }

      if (!response.ok) {
        return res.status(response.status).json({
          success: false,
          message: 'Python AI analysis failed.',
        });
      }

      return res.status(200).json(result);
    } catch (error) {
      console.error('Python AI service error:', error);

      return res.status(503).json({
        success: false,
        message: 'Python AI service is unavailable.',
      });
    }
  }
);


// ============================================
// RAG DOUBT ASSISTANT - COURSE NOTES (TF-IDF)
// ============================================
// Grounded, extractive answers over the JavaScript course notes
// (backend/notesCorpus.js + backend/rag.js). Unlike /api/ai-chat this
// needs no LLM/API key and never invents text: it quotes retrieved note
// sections with citations, and refuses when the notes do not cover the
// question. Stateless — RAG exchanges are not saved as conversations.

app.get('/api/rag-topics', authenticateToken, (req, res) => {
  const topics = listTopics();
  return res.status(200).json({
    success: true,
    mode: 'extractive-tfidf-rag',
    count: topics.length,
    topics,
  });
});

app.post('/api/rag-chat', authenticateToken, ragLimiter, (req, res) => {
  const question =
    typeof req.body?.question === 'string'
      ? req.body.question
      : req.body?.message;

  if (
    typeof question !== 'string' ||
    !question.trim() ||
    question.length > 1000
  ) {
    return res.status(400).json({
      success: false,
      message: 'Please enter a valid question (maximum 1000 characters).',
    });
  }

  const result = answerQuestion(question.trim());

  return res.status(200).json({
    success: true,
    mode: 'extractive-tfidf-rag',
    // `reply` mirrors /api/ai-chat so the tutor UI can render both modes
    // the same way; `answer` is the explicit RAG field.
    reply: result.answer,
    answer: result.answer,
    grounded: result.grounded,
    refused: result.refused,
    citations: result.citations,
  });
});

// ============================================
// AI TUTOR CHAT - GEMINI + MONGODB HISTORY
// ============================================

app.post(
  '/api/ai-chat',
  authenticateToken,
  chatLimiter,
  async (req, res) => {
    try {
      const { message, conversationId } = req.body;

      // Validate user message
      if (
        typeof message !== 'string' ||
        !message.trim() ||
        message.length > 5000
      ) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid message (maximum 5000 characters).',
        });
      }

      const userMessage = message.trim();
      let conversation = null;

      // Find existing conversation, if an ID was provided
      if (conversationId) {
        if (
          typeof conversationId !== 'string' ||
          !mongoose.Types.ObjectId.isValid(conversationId)
        ) {
          return res.status(400).json({
            success: false,
            message: 'Invalid conversation ID.',
          });
        }

        conversation = await ChatConversation.findOne({
          _id: conversationId,
          userId: req.user._id,
        });

        if (!conversation) {
          return res.status(404).json({
            success: false,
            message: 'Conversation not found.',
          });
        }
      }

      // Use saved database history for the AI
      const history = conversation
        ? conversation.messages.map((item) => ({
            role: item.role,
            content: item.content,
          }))
        : [];

      console.log(
        'AI Tutor request received from:',
        req.user.email
      );

      // Connect Node.js to Python FastAPI
      const pythonResponse = await fetch(
        `${PYTHON_AI_URL}/chat`,
        {
          method: 'POST',
          headers: aiServiceHeaders(),
          body: JSON.stringify({
            message: userMessage,
            history: history.slice(-12),
          }),
        }
      );

      const responseText = await pythonResponse.text();

      let result;

      try {
        result = JSON.parse(responseText);
      } catch {
        console.error('Invalid Python AI response:', responseText);

        return res.status(502).json({
          success: false,
          message: 'Python AI returned an invalid response.',
        });
      }

      if (!pythonResponse.ok) {
        console.error('Gemini AI error:', result);

        return res.status(pythonResponse.status).json({
          success: false,
          message: 'AI Tutor could not generate a response.',
        });
      }

      if (
        typeof result.reply !== 'string' ||
        !result.reply.trim()
      ) {
        return res.status(502).json({
          success: false,
          message: 'AI Tutor returned an empty response.',
        });
      }

      // Save successful conversation messages in MongoDB
      if (conversation) {
        conversation.messages.push(
          { role: 'user', content: userMessage },
          { role: 'assistant', content: result.reply }
        );

        await conversation.save();
      } else {
        conversation = await ChatConversation.create({
          userId: req.user._id,
          title: userMessage.slice(0, 60),
          messages: [
            { role: 'user', content: userMessage },
            { role: 'assistant', content: result.reply },
          ],
        });
      }

      console.log('AI Tutor response saved successfully!');

      return res.status(200).json({
        success: true,
        reply: result.reply,
        model: result.model,
        conversationId: conversation._id,
      });

    } catch (error) {
      console.error('AI Tutor backend error:', error);

      return res.status(500).json({
        success: false,
        message: 'AI Tutor could not complete your request.',
      });
    }
  }
);

// ============================================
// AI TUTOR - CONVERSATION HISTORY
// ============================================

// GET ALL CONVERSATIONS
app.get(
  '/api/ai-conversations',
  authenticateToken,
  async (req, res) => {
    try {
      const conversations = await ChatConversation.find({
        userId: req.user._id,
      })
        .select('title createdAt updatedAt')
        .sort({ updatedAt: -1 });

      return res.status(200).json({
        success: true,
        conversations,
      });
    } catch (error) {
      console.error('Get conversations error:', error);

      return res.status(500).json({
        success: false,
        message: 'Could not retrieve conversations.',
      });
    }
  }
);

// GET ONE CONVERSATION
app.get(
  '/api/ai-conversations/:id',
  authenticateToken,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid conversation ID.',
        });
      }

      const conversation = await ChatConversation.findOne({
        _id: id,
        userId: req.user._id,
      });

      if (!conversation) {
        return res.status(404).json({
          success: false,
          message: 'Conversation not found.',
        });
      }

      return res.status(200).json({
        success: true,
        conversation,
      });
    } catch (error) {
      console.error('Get conversation error:', error);

      return res.status(500).json({
        success: false,
        message: 'Could not retrieve conversation.',
      });
    }
  }
);

// DELETE ONE CONVERSATION
app.delete(
  '/api/ai-conversations/:id',
  authenticateToken,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid conversation ID.',
        });
      }

      const deletedConversation =
        await ChatConversation.findOneAndDelete({
          _id: id,
          userId: req.user._id,
        });

      if (!deletedConversation) {
        return res.status(404).json({
          success: false,
          message: 'Conversation not found.',
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Conversation deleted successfully.',
      });
    } catch (error) {
      console.error('Delete conversation error:', error);

      return res.status(500).json({
        success: false,
        message: 'Could not delete conversation.',
      });
    }
  }
);

// ============================================
// SAVE AI ANALYSIS TO QUIZ RESULT
// ============================================

app.patch(
  '/api/quiz-results/:id/ai-analysis',
  authenticateToken,
  async (req, res) => {
    try {
      const { aiAnalysis } = req.body;

      if (
        !aiAnalysis ||
        typeof aiAnalysis !== 'object' ||
        Array.isArray(aiAnalysis)
      ) {
        return res.status(400).json({
          success: false,
          message: 'Valid AI analysis data is required.',
        });
      }

      const updatedResult =
        await QuizResult.findOneAndUpdate(
          {
            _id: req.params.id,
            userId: req.user._id,
          },
          {
            $set: {
              aiAnalysis,
              weakConcepts: aiAnalysis.weak_concepts || [],
              roadmap: aiAnalysis.roadmap || [],
            },
          },
          {
            new: true,
            runValidators: true,
          }
        );

      if (!updatedResult) {
        return res.status(404).json({
          success: false,
          message: 'Quiz result not found.',
        });
      }

      return res.status(200).json({
        success: true,
        message: 'AI analysis saved successfully!',
        data: updatedResult,
      });
    } catch (error) {
      console.error('AI analysis update error:', error);

      return res.status(500).json({
        success: false,
        message: 'Could not save AI analysis.',
      });
    }
  }
);

// ============================================
// SMART GAP DETECTOR
// ============================================


app.post('/api/analyze-practice-gaps', authenticateToken, async (req, res) => {
  try {
    console.log('\n========== COMBINED SMART GAP DETECTOR ==========');

    // STEP 1: Get the logged-in student's latest diagnostic quiz
    const diagnosticResult = await QuizResult.findOne({
      userId: req.user._id,
    })
      .sort({ createdAt: -1 })
      .lean();

    let formattedDiagnostic = null;

    if (diagnosticResult) {
      const conceptScores = diagnosticResult.conceptScores || {};

      formattedDiagnostic = {
        score: diagnosticResult.score,
        percentage: diagnosticResult.percentage,
        conceptScores:
          conceptScores instanceof Map
            ? Object.fromEntries(conceptScores)
            : conceptScores,
      };
    }

    console.log(
      'Diagnostic result found:',
      Boolean(formattedDiagnostic)
    );

    // STEP 2: Get this student's practice results
    const practiceResults = await PracticeResult.find({
      userId: req.user._id,
    })
      .sort({ createdAt: 1 })
      .lean();

    console.log(
      'Practice records found:',
      practiceResults.length
    );

    // STEP 3: Format practice answers for Python AI
    const formattedResults = practiceResults
      .map((attempt) => {
        if (
          !attempt.concept ||
          !Array.isArray(attempt.answers)
        ) {
          return null;
        }

        const validAnswers = attempt.answers
          .filter((answer) => {
            return (
              Number.isInteger(answer.questionIndex) &&
              answer.questionIndex >= 0 &&
              Number.isInteger(answer.selectedAnswer) &&
              answer.selectedAnswer >= 0 &&
              typeof answer.correct === 'boolean' &&
              Number.isFinite(answer.timeTakenSeconds) &&
              answer.timeTakenSeconds >= 0 &&
              validDifficulties.includes(answer.difficulty) &&
              validGapTypes.includes(answer.gapType) &&
              typeof answer.skill === 'string' &&
              answer.skill.trim().length > 0
            );
          })
          .map((answer) => ({
            questionIndex: answer.questionIndex,
            selectedAnswer: answer.selectedAnswer,
            correct: answer.correct,
            timeTakenSeconds: answer.timeTakenSeconds,
            difficulty: answer.difficulty,
            gapType: answer.gapType,
            skill: answer.skill.trim(),
          }));

        if (validAnswers.length === 0) {
          return null;
        }

     return {
  concept: String(attempt.concept),
  createdAt: attempt.createdAt
    ? new Date(attempt.createdAt).toISOString()
    : null,
  answers: validAnswers,
};
      })
      .filter(Boolean);

    console.log(
      'Valid practice attempts:',
      formattedResults.length
    );

    // STEP 4: Check whether any assessment data exists
    if (!formattedDiagnostic && formattedResults.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Complete a diagnostic quiz or practice quiz first.',
      });
    }

    // STEP 5: Send diagnostic + practice data to Python AI
    const pythonUrl =
      `${PYTHON_AI_URL}/analyze-combined-performance`;

    console.log('Connecting to Python AI:', pythonUrl);

    const pythonResponse = await fetch(pythonUrl, {
      method: 'POST',
      headers: aiServiceHeaders(),
      body: JSON.stringify({
        diagnostic_result: formattedDiagnostic,
        practice_results: formattedResults,
      }),
    });

    // STEP 6: Read Python response
    const responseText = await pythonResponse.text();
    console.log("PYTHON STATUS:", pythonResponse.status);
console.log("PYTHON RESPONSE:", responseText);

    let result;

    try {
      result = JSON.parse(responseText);
    } catch (parseError) {
      console.error('Invalid Python response:', responseText);

      return res.status(502).json({
        success: false,
        message: 'Python AI returned an invalid response.',
      });
    }

    if (!pythonResponse.ok) {
      console.error('Python AI error:', result);

      return res.status(pythonResponse.status).json({
        success: false,
        message: 'Combined AI analysis failed.',
      });
    }

    // STEP 7: Return combined analysis to frontend
    console.log('Combined Smart Gap Detector successful!');
    console.log('==============================================\n');

    return res.status(200).json(result);

  } catch (error) {
    console.error('COMBINED SMART GAP ERROR:', error);

    return res.status(500).json({
      success: false,
      message: 'Combined Smart Gap Detector failed.',
    });
  }
});


// ============================================
// START SERVER AFTER CONNECTING TO MONGODB
// ============================================

async function startServer() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is missing.');
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is missing.');
    }

    await mongoose.connect(process.env.MONGODB_URI);

    console.log('MongoDB Atlas connected successfully! 💜');
    console.log('Python AI URL:', PYTHON_AI_URL);

    app.listen(PORT, '0.0.0.0', () => {
      console.log(
        `LearnAdapt AI server running on port ${PORT}`
      );
    });
  } catch (error) {
    console.error('Backend startup failed:', error.message);
    process.exit(1);
  }
}

startServer();
