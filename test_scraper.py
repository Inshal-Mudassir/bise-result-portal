import json

from scraper import fetch_result


def main():
    exam = input("Enter exam value: ").strip()
    roll = input("Enter roll number: ").strip()

    try:
        result = fetch_result(exam, roll)
        if result is None:
            print("\nNo result found for this exam session and roll number.")
        else:
            print("\nResult fetched successfully!")
            print(json.dumps(result, indent=4, ensure_ascii=False))
    except (ValueError, RuntimeError, Exception) as error:
        print("\nError:", error)


if __name__ == "__main__":
    main()
