# Reeve's World

A small static website with true stories for curious kids. Each story ends with a 3-question quiz.

- `stories.js`: all stories and quizzes. In each question the first answer is the correct one. The app shuffles them.
- `app.js`: picks stories, tracks reading time, runs the quiz and keeps the reading log.
- `credits.html` and `credits.js`: photo credits and fact sources.

Reading history and likes are saved only in the browser. A grown-up can see quiz scores and reading checks under Grown-ups on the same device.

To run it: `python3 -m http.server` and open http://localhost:8000.
