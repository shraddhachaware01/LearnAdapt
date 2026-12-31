# Classmate testing checklist

LearnAdapt is live at https://learn-adapt-nine.vercel.app (free tiers, so
the first load can be slow while the backend wakes up). Before calling it
recruiter-ready, 10-20 classmates should try it and report what breaks.
This checklist keeps every tester on the same path so results can be
compared.

## Ask each tester to do, in order

1. Register a fresh account and log in.
2. Take the JavaScript quiz once, answering honestly (not all one option).
3. Open the roadmap and note whether the first topic matches what the quiz
   showed as weakest.
4. Open Notes Assistant, ask one question from the notes, and check the
   answer shows its source; then ask one off-topic question and check it
   refuses instead of inventing an answer.
5. Open AI Tutor and ask one JavaScript doubt.
6. Reload the page on an inner screen (for example the roadmap) and note
   whether it still loads.

## Record for each tester

- Device and browser.
- Time for first load (cold start) in seconds, roughly.
- Any error, blank screen, or wrong-looking result, with the exact step.
- One thing that confused them, in their own words.
- Whether the roadmap's first topic felt right: yes / no / unsure.

## Honest limits to tell testers

- The analysis is rule-based (labelled as such in the app), not a trained
  ML model.
- Free-tier hosting: slow first load is expected, not a bug to report
  twice.
- Do not enter real personal data beyond a name and email for the test
  account.

## After testing

Count how many testers finished all six steps, list every distinct bug
once, and fix in order: blocks sign-up or quiz first, wrong roadmap
second, wording last. Do not publish tester counts or quotes that were
not actually collected.
