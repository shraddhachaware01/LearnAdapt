
const mongoose = require('mongoose');

const quizResultSchema = new mongoose.Schema(
  {
    // Link quiz result to the logged-in student
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    score: {
      type: Number,
      required: true,
      min: 0,
    },

    totalQuestions: {
      type: Number,
      required: true,
      min: 1,
    },

    percentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    conceptScores: {
      type: Map,
      of: Number,
      default: {},
    },

    learningLevel: {
      type: String,
      enum: ['Weak', 'Medium', 'Strong'],
      required: true,
    },

    weakConcepts: {
      type: [String],
      default: [],
    },

    roadmap: {
      type: [String],
      default: [],
    },

    // Stores Python AI analysis results
    aiAnalysis: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('QuizResult', quizResultSchema);
