import pandas as pd
import math
from datetime import datetime, date

# ==========================================
# CONFIGURATION
# ==========================================

EXCEL_FILE = r"C:\Users\ahsan\OneDrive\Desktop\dbi-main\D.xlsx"
OUTPUT_FILE = r"C:\Users\ahsan\OneDrive\Desktop\dbi-main\insert_queries.sql"
TABLE_NAME = "INV_PRODUCT"


# ==========================================
# VALUE CONVERTER
# ==========================================

def postgres_value(value):

    # NULL / NaN
    if value is None:
        return "NULL"

    if pd.isna(value):
        return "NULL"

    # Date / DateTime
    if isinstance(value, (datetime, date)):
        return "'" + value.strftime("%Y-%m-%d %H:%M:%S") + "'"

    # Boolean
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"

    # Integer / Float
    if isinstance(value, (int, float)):

        if isinstance(value, float) and math.isnan(value):
            return "NULL"

        # 10.0 ko 10 bana do
        if isinstance(value, float) and value.is_integer():
            return str(int(value))

        return str(value)

    # String
    value = str(value).strip()

    if value == "":
        return "NULL"

    # PostgreSQL single quote escape
    value = value.replace("'", "''")

    return "'" + value + "'"


# ==========================================
# READ EXCEL
# ==========================================

print("Reading Excel file:")
print(EXCEL_FILE)
print()

df = pd.read_excel(
    EXCEL_FILE,
    engine="openpyxl"
)

print("Excel successfully loaded!")
print("Total rows:", len(df))
print("Columns:")
print(list(df.columns))
print()


# ==========================================
# CLEAN COLUMN NAMES
# ==========================================

df.columns = [
    str(col).strip().upper()
    for col in df.columns
]


# ==========================================
# CREATE COLUMN LIST
# ==========================================

columns = list(df.columns)

column_list = ", ".join(
    f'"{col}"'
    for col in columns
)


# ==========================================
# GENERATE INSERT QUERIES
# ==========================================

queries = []

for index, row in df.iterrows():

    values = []

    for col in columns:
        values.append(
            postgres_value(row[col])
        )

    value_list = ", ".join(values)

    query = (
        f'INSERT INTO "{TABLE_NAME}" ({column_list}) '
        f"VALUES ({value_list});"
    )

    queries.append(query)


# ==========================================
# WRITE SQL FILE
# ==========================================

with open(
    OUTPUT_FILE,
    "w",
    encoding="utf-8"
) as file:

    file.write("\n".join(queries))


# ==========================================
# DONE
# ==========================================

print("==========================================")
print("DONE!")
print("==========================================")
print("Rows processed:", len(df))
print("SQL file:")
print(OUTPUT_FILE)
print()
print("INSERT queries generated successfully.")
