from pathlib import Path

import pandas as pd


def _clean_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    cleaned = df.dropna(axis=0, how="all").dropna(axis=1, how="all")
    if cleaned.empty:
        return cleaned

    unnamed_columns = sum(str(column).startswith("Unnamed:") for column in cleaned.columns)
    should_promote_first_row = unnamed_columns >= max(1, len(cleaned.columns) // 2)
    if should_promote_first_row and len(cleaned.index) > 0:
        header = cleaned.iloc[0].tolist()
        candidate = cleaned.iloc[1:].copy()
        candidate.columns = [
            str(value).strip() if pd.notna(value) and str(value).strip() else f"column_{index}"
            for index, value in enumerate(header)
        ]
        candidate = candidate.dropna(axis=0, how="all").dropna(axis=1, how="all")
        if not candidate.empty:
            cleaned = candidate

    return cleaned.reset_index(drop=True)


def _pick_best_excel_sheet(file_path: str) -> pd.DataFrame:
    workbook = pd.ExcelFile(file_path)
    candidates: list[tuple[int, int, pd.DataFrame]] = []

    for index, sheet_name in enumerate(workbook.sheet_names):
        sheet_df = pd.read_excel(file_path, sheet_name=sheet_name)
        sheet_df = _clean_dataframe(sheet_df)
        if sheet_df.empty:
            continue

        numeric_cols = len(sheet_df.select_dtypes(include="number").columns)
        score = numeric_cols * 1000 + len(sheet_df.columns) * 10 + len(sheet_df)
        candidates.append((score, -index, sheet_df))

    if not candidates:
        return pd.DataFrame()

    return max(candidates, key=lambda item: (item[0], item[1]))[2]


def read_tabular_file(file_path: str) -> pd.DataFrame:
    suffix = Path(file_path).suffix.lower()
    if suffix == ".csv":
        return _clean_dataframe(pd.read_csv(file_path))
    if suffix == ".xlsx":
        return _pick_best_excel_sheet(file_path)
    raise ValueError(f"Unsupported tabular file type: {suffix or 'unknown'}")
