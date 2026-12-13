import re

import requests
from bs4 import BeautifulSoup


URL = "https://www.bisefsd.edu.pk/MatricResults.aspx"
BOARD_NAME = "BISE Faisalabad"


def fetch_result(exam_value, roll_number):
    """
    Fetch a student's result from the BISE Faisalabad website.

    Returns a dictionary containing board, exam session, student details,
    and subject marks. Returns None when the board reports no matching result.
    """
    exam_value = str(exam_value).strip()
    roll_number = str(roll_number).strip()

    if not roll_number.isdigit() or not 100000 <= int(roll_number) <= 999999:
        raise ValueError("Roll number must contain exactly 6 digits.")

    with requests.Session() as session:
        session.headers.update({"User-Agent": "Mozilla/5.0"})

        # Load the original ASP.NET Web Forms page and its hidden form values.
        response = session.get(URL, timeout=20)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "html.parser")

        form = soup.find("form")
        if not form:
            raise RuntimeError("Result form not found.")

        payload = {}
        for field in form.find_all("input", type="hidden"):
            name = field.get("name")
            if name:
                payload[name] = field.get("value", "")

        exam_dropdown = soup.find(
            "select",
            id="ContentPlaceHolder1_ddlExam"
        )
        if not exam_dropdown:
            raise RuntimeError("Exam dropdown not found.")

        exam_options = {
            option.get("value"): option.get_text(strip=True)
            for option in exam_dropdown.find_all("option")
            if option.get("value") is not None
        }

        if exam_value not in exam_options:
            raise ValueError("Invalid exam session.")

        exam_name = exam_options[exam_value]

        payload["ctl00$ContentPlaceHolder1$ddlExam"] = exam_value
        payload["ctl00$ContentPlaceHolder1$txtRollNo"] = roll_number
        payload["ctl00$ContentPlaceHolder1$btnResult"] = " Get Result"

        result_response = session.post(
            URL,
            data=payload,
            headers={
                "Referer": URL,
                "Origin": "https://www.bisefsd.edu.pk"
            },
            timeout=30
        )
        result_response.raise_for_status()

    result_soup = BeautifulSoup(result_response.text, "html.parser")
    page_text = result_soup.get_text(" ", strip=True)

    if "Invalid Exam Session / Roll No" in page_text:
        return None

    roll_match = re.search(r"Roll No:\s*(\d+)", page_text)
    name_match = re.search(
        r"Name:\s*(.*?)\s+Father's Name:",
        page_text
    )
    father_match = re.search(
        r"Father's Name:\s*(.*?)\s+Sr\.\s*#",
        page_text
    )

    student = {
        "roll_number": roll_match.group(1) if roll_match else roll_number,
        "name": name_match.group(1).strip() if name_match else None,
        "father_name": father_match.group(1).strip() if father_match else None
    }

    def parse_mark(value):
        value = value.strip()
        if value in ("", "--", "-"):
            return None
        try:
            return int(value)
        except ValueError:
            return value

    subjects = []
    for table in result_soup.find_all("table"):
        table_text = table.get_text(" ", strip=True).lower()
        if all(word in table_text for word in (
            "subject", "max.marks", "part i", "part ii", "total"
        )):
            for row in table.find_all("tr"):
                cells = row.find_all(["td", "th"], recursive=False)
                values = [cell.get_text(" ", strip=True) for cell in cells]

                if len(values) < 6 or not values[0].strip().isdigit():
                    continue

                subjects.append({
                    "subject": values[1],
                    "maximum_marks": parse_mark(values[2]),
                    "part_1": parse_mark(values[3]),
                    "part_2": parse_mark(values[4]),
                    "total": parse_mark(values[5])
                })

            if subjects:
                break

    if not subjects:
        raise RuntimeError(
            "Result was returned, but the subject marks table could not be found."
        )

    return {
        "board": BOARD_NAME,
        "exam_session": exam_name,
        "student": student,
        "subjects": subjects
    }
