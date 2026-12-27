# Reeve's World

A small static website with true stories for curious kids. Each story ends with a 3-question quiz.

- `stories.js`: all stories and quizzes. In each question the first answer is the correct one. The app shuffles them.
- `app.js`: picks stories, tracks reading time, runs the quiz and sends results.
- `credits.html` and `credits.js`: photo credits and fact sources.

Reading history and likes are saved only in the browser. Quiz results are emailed through [Web3Forms](https://web3forms.com) using an access key that a grown-up sets on the device. Do not commit the key: anyone who has it can send email to that inbox.

To run it: `python3 -m http.server` and open http://localhost:8000.
