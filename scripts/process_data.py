
from pathlib import Path
import argparse
import json
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
OUTPUT_DIR = ROOT / "public" / "data"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

COLUMNS = [
    "CASE_NUMBER",
    "CASE_STATUS",
    "VISA_CLASS",
    "DECISION_DATE",
    "EMPLOYER_NAME",
    "SOC_TITLE",
    "WORKSITE_STATE",
    "FULL_TIME_POSITION",
    "WAGE_RATE_OF_PAY_FROM",
    "WAGE_UNIT_OF_PAY",
    "TOTAL_WORKER_POSITIONS",
    "NEW_EMPLOYMENT"
]

WAGE_MULTIPLIERS = {
    "HOUR": 2080,
    "WEEK": 52,
    "BI-WEEKLY": 26,
    "BIWEEKLY": 26,
    "MONTH": 12,
    "YEAR": 1
}


def process_year(year):
    path = RAW_DIR / f"LCA_Disclosure_Data_FY{year}_Q4.xlsx"

    print(f"\nReading FY{year}...", flush=True)

    df = pd.read_excel(
        path,
        engine="calamine",
        usecols=COLUMNS
    )

    df = df.dropna(subset=["CASE_NUMBER"])
    raw_count = len(df)

    dates = pd.to_datetime(
        df["DECISION_DATE"], errors="coerce"
    )

    # Verify actual reporting coverage.
    print(f"Raw records: {raw_count:,}")
    print(f"Coverage: {dates.min()} to {dates.max()}")

    # Keep H-1B applications only.
    df = df[
        df["VISA_CLASS"].astype(str)
        .str.strip().str.upper().eq("H-1B")
    ].copy()

    df = df.drop_duplicates(subset=["CASE_NUMBER"])

    # Standardize employer names.
    df["employer"] = (
        df["EMPLOYER_NAME"]
        .fillna("Unknown")
        .astype(str)
        .str.upper()
        .str.strip()
        .str.replace(r"\s+", " ", regex=True)
        .str.replace(r"[,.]", "", regex=True)
    )

    df["occupation"] = (
        df["SOC_TITLE"]
        .fillna("Unknown")
        .astype(str)
        .str.strip()
        .str.title()
    )

    df["state"] = (
        df["WORKSITE_STATE"]
        .fillna("Unknown")
        .astype(str)
        .str.strip()
        .str.upper()
    )

    df["status"] = (
        df["CASE_STATUS"]
        .fillna("Unknown")
        .astype(str)
        .str.strip()
        .str.upper()
    )

    # Convert reported wage lower bounds to annual units.
    wages = pd.to_numeric(
        df["WAGE_RATE_OF_PAY_FROM"], errors="coerce"
    )

    units = (
        df["WAGE_UNIT_OF_PAY"]
        .astype(str)
        .str.strip()
        .str.upper()
    )

    df["annual_wage"] = wages * units.map(
        WAGE_MULTIPLIERS
    )

    # Only use full-time records for wage comparisons.
    full_time = (
        df["FULL_TIME_POSITION"]
        .astype(str)
        .str.strip()
        .str.upper()
        .eq("Y")
    )

    # Exclude part-time and extreme wage values
    # from compensation analysis.
    # Preserve these records for filing counts.
    valid_wage = df["annual_wage"].between(15000, 1000000)

    df.loc[
        ~full_time | ~valid_wage,
        "annual_wage"
    ] = float("nan")

    print(
        f"Valid wage records: "
        f"{df['annual_wage'].notna().sum():,}"
    )

    df["positions"] = pd.to_numeric(
        df["TOTAL_WORKER_POSITIONS"],
        errors="coerce"
    ).fillna(0)

    df["new_employment"] = pd.to_numeric(
        df["NEW_EMPLOYMENT"],
        errors="coerce"
    ).fillna(0)

    df["year"] = year
    df["certified"] = df["status"].eq("CERTIFIED").astype(int)

    # Aggregate records for efficient browser rendering.
    result = (
        df.groupby(
            ["year", "employer", "occupation", "state"],
            dropna=False
        )
        .agg(
            filings=("CASE_NUMBER", "count"),
            certified=("certified", "sum"),
            positions=("positions", "sum"),
            new_employment=("new_employment", "sum"),
            wage_sum=("annual_wage", "sum"),
            wage_count=("annual_wage", "count")
        )
        .reset_index()
    )

    metadata = {
        "year": year,
        "raw_records": raw_count,
        "h1b_records": len(df),
        "start_date": str(dates.min().date()),
        "end_date": str(dates.max().date())
    }

    print(f"H-1B records: {len(df):,}")
    print(f"Aggregated records: {len(result):,}")
    print(f"Employers: {df['employer'].nunique():,}")

    return result, metadata


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--years",
        nargs="+",
        type=int,
        default=[2022, 2023, 2024, 2025, 2026]
    )
    args = parser.parse_args()

    results = []
    metadata = []

    for year in sorted(set(args.years)):
        result, info = process_year(year)
        results.append(result)
        metadata.append(info)

    combined = pd.concat(results, ignore_index=True)

    output = OUTPUT_DIR / "filings.csv"
    combined.to_csv(output, index=False)

    with open(OUTPUT_DIR / "metadata.json", "w") as f:
        json.dump(metadata, f, indent=2)

    print("\nProcessing complete!")
    print(f"Output: {output}")
    print(f"Total filings: {combined['filings'].sum():,}")
    print(f"File size: {output.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
