import requests
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

from scraper import fetch_result


app = Flask(__name__)

# In-memory storage is suitable for local development and a single-process demo.
# For a multi-worker deployment, configure a shared limiter storage backend.
limiter = Limiter(
    get_remote_address,
    app=app,
    default_limits=[]
)


@app.after_request
def prevent_caching(response):
    response.headers["Cache-Control"] = "no-store"
    return response


@app.errorhandler(429)
def handle_rate_limit(error):
    return jsonify({
        "status": "error",
        "message": "Too many requests. Please wait one minute before trying again."
    }), 429


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/test")
def test():
    return jsonify({
        "status": "success",
        "message": "BISE Result API is working!"
    })


@app.route("/api/sessions")
def get_sessions():
    try:
        response = requests.get(
            "https://www.bisefsd.edu.pk/MatricResults.aspx",
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=20
        )
        response.raise_for_status()

        soup = BeautifulSoup(response.text, "html.parser")
        dropdown = soup.find(
            "select",
            id="ContentPlaceHolder1_ddlExam"
        )

        if not dropdown:
            return jsonify({
                "status": "error",
                "message": "Exam sessions could not be loaded."
            }), 502

        sessions = [
            {
                "name": option.get_text(strip=True),
                "value": option.get("value")
            }
            for option in dropdown.find_all("option")
            if option.get("value")
        ]

        return jsonify({
            "status": "success",
            "sessions": sessions
        })

    except requests.RequestException:
        app.logger.exception("Unable to load BISE examination sessions")
        return jsonify({
            "status": "error",
            "message": "Could not connect to the board website. Try again later."
        }), 502


@app.route("/api/result", methods=["POST"])
@limiter.limit("5 per minute")
def get_result():
    data = request.get_json(silent=True) or {}
    exam = data.get("exam")
    roll = data.get("roll")

    if not exam or not roll:
        return jsonify({
            "status": "error",
            "message": "Exam session and roll number are required."
        }), 400

    exam = str(exam).strip()
    roll = str(roll).strip()

    try:
        result = fetch_result(exam, roll)

        if result is None:
            return jsonify({
                "status": "error",
                "message": "No result found for this exam session and roll number."
            }), 404

        return jsonify({
            "status": "success",
            "data": result
        })

    except ValueError as error:
        return jsonify({
            "status": "error",
            "message": str(error)
        }), 400

    except requests.RequestException:
        app.logger.exception("Request to BISE failed")
        return jsonify({
            "status": "error",
            "message": "Could not connect to the BISE website. Try again later."
        }), 502

    except RuntimeError as error:
        app.logger.exception("Could not parse BISE result page")
        return jsonify({
            "status": "error",
            "message": str(error)
        }), 502


if __name__ == "__main__":
    # Debug is disabled by default. Do not expose Flask's development server publicly.
    app.run(host="127.0.0.1", port=5000, debug=False)
