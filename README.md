# BISE Faisalabad Result Portal

An independent Flask-based result lookup and presentation project. It retrieves examination sessions and result information from the BISE Faisalabad Matric Results page and presents the returned data in a responsive interface.

This is **not** an official BISE Faisalabad website and is not affiliated with or endorsed by the board.

## Features

- Dynamically loads examination sessions from the board page.
- Retrieves a result using an examination session and six-digit roll number.
- Uses a `requests.Session` and ASP.NET hidden form fields for the board form submission.
- Responsive frontend with light/dark theme toggle.
- Student details and subject-wise marks table.
- Calculates totals and percentage from the returned numeric marks.
- Highlights highest and lowest subject totals.
- Print-friendly marksheet.
- JSON API endpoints.
- Basic per-IP rate limit on result lookups.

## Requirements

- Python 3.10 or newer (the project has been developed/tested by the user with Python 3.14).
- Internet access to reach the BISE website.

## Setup on Fedora / Linux

Open a terminal in this project directory.

```bash
python -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Start the local application:

```bash
python app.py
```

Open:

- Website: http://127.0.0.1:5000
- API health check: http://127.0.0.1:5000/api/test

## API endpoints

### `GET /api/sessions`

Loads the current examination session list from the BISE website.

### `POST /api/result`

Request JSON:

```json
{
  "exam": "76",
  "roll": "123456"
}
```

A successful response contains `data.board`, `data.exam_session`, `data.student`, and `data.subjects`.

The result endpoint is limited to 5 requests per minute per client IP by default. The Flask-Limiter default in-memory storage is suitable for local development/single-process testing only. For a multi-worker production deployment, configure a shared storage backend such as Redis and review the limit according to the board's usage rules.

## Social links

The footer currently contains `href="#"` placeholders for WhatsApp, email, LinkedIn, and GitHub. Replace those values in `templates/index.html` with your real contact/profile URLs before publishing.

## Important notes

- Do not present this project as an official board website.
- Respect the board's website terms, robots/access policies, rate limits, and applicable privacy rules.
- Do not use this project to access protected information or bypass CAPTCHA, authentication, or other access controls.
- Treat student result data as personal information. Avoid logging, publishing, or sharing another person's result without permission.
- POST keeps the roll number out of the URL, but does not hide it from the browser's network tools or the server. Use HTTPS when deployed.
- The Flask development server is not intended for public production hosting. Use a production WSGI server and configure deployment security before making the site public.
- The percentage is a mathematical calculation based on the marks returned by the board page. It does not establish an official grade, pass/fail decision, or distinction.

## Project structure

```text
BISE_Result_Portal/
├── app.py
├── scraper.py
├── test_scraper.py
├── requirements.txt
├── .gitignore
├── README.md
├── templates/
│   └── index.html
└── static/
    ├── css/
    │   └── style.css
    └── js/
        └── app.js
```
