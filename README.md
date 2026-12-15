# VisaLens | Employment Intelligence

An interactive data visualization platform for exploring historical H-1B Labor Condition Application (LCA) activity across employers, occupations, and U.S. worksites.

Developed by Lyn Jung for CS 4460: Information Visualization at Georgia Tech.

## Overview

VisaLens transforms publicly available U.S. Department of Labor disclosure data into an interactive dashboard designed to help international students and skilled workers explore historical employment sponsorship activity.

## Features

- Employer search
- Fiscal year, worksite state, and occupation filtering
- Interactive employer rankings and sorting
- Historical filing trends
- Geographic distribution of applications
- Occupational wage comparisons
- Coordinated visualizations and details on demand

## Technology Stack

- React
- TypeScript
- D3.js
- Vite
- Python
- Pandas
- CSS

## Dataset

Source: U.S. Department of Labor, Office of Foreign Labor Certification (OFLC).

https://www.dol.gov/agencies/eta/foreign-labor/performance

The dataset includes Q4 decision records (July–September) from fiscal years 2022 through 2026.

- 605,268 original application records
- 587,001 processed H-1B application records
- 60,291 unique normalized employer names
- 862,627 requested worker positions

## Installation and Deployment

Prerequisites: Node.js and npm.

From the project directory, install dependencies:

```
npm install
```

Start the development server:

```
npm run dev
```

Open the localhost URL displayed in the terminal.

To create a production build:

```
npm run build
```

To preview the production build:

```
npm run preview
```

The processed datasets are included in `public/data/`, so downloading the original Excel files is not necessary to run the application.

## Data Processing

To reproduce the processed dataset, download the five LCA Q4 disclosure spreadsheets for FY2022–2026 from the official Department of Labor website and place them in `data/raw/`.

Create a Python virtual environment and install dependencies:

```
python3 -m venv .venv
source .venv/bin/activate
pip install pandas openpyxl python-calamine
```

Run the preprocessing script:

```
python scripts/process_data.py
```

The pipeline filters H-1B records, removes duplicate case numbers within each reporting year, normalizes employer names, standardizes wage units, and aggregates records for browser-based visualization.

## Data Limitations

LCA records do not represent approved visas or actual hires. Historical application activity does not guarantee future sponsorship or CPT eligibility.

Geographic information represents the first reported worksite. Employer names are normalized strings rather than verified corporate identities.

Wage estimates use annualized reported wage lower bounds for full-time positions. Annualized values outside $15,000–$1,000,000 are excluded from wage calculations to reduce the influence of potential reporting errors. These applications remain included in filing counts.

The dataset covers comparable Q4 reporting periods, not complete fiscal years.

## Author

Lyn Jung

Georgia Institute of Technology

CS 4460 — Information Visualization, Fall 2026