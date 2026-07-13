import pandas as pd
import numpy as np
from typing import Dict, Any, Tuple, List

def clean_and_summarize(file_path: str, filename: str) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Reads a CSV or Excel file (up to 50MB as enforced by the server),
    cleans the data, and returns a summary + chart_data for the frontend.
    """
    try:
        if filename.endswith('.csv'):
            df = pd.read_csv(file_path)
        elif filename.endswith(('.xls', '.xlsx')):
            df = pd.read_excel(file_path)
        else:
            raise ValueError("Unsupported file format")
    except Exception as e:
        raise ValueError(f"Error reading file: {str(e)}")

    # 1. Drop complete duplicates
    df = df.drop_duplicates()

    # 2. Drop columns with > 50% missing values
    threshold = 0.5
    missing_ratio = df.isnull().mean()
    cols_to_drop = missing_ratio[missing_ratio > threshold].index
    df = df.drop(columns=cols_to_drop)

    # 3. Clean corrupted strings
    string_cols = df.select_dtypes(include=['object', 'string']).columns
    for col in string_cols:
        mask = df[col].notnull()
        df.loc[mask, col] = df.loc[mask, col].astype(str).str.strip()
        df.loc[mask, col] = df.loc[mask, col].str.replace(r'\s+', ' ', regex=True)
        df[col] = df[col].replace({'': np.nan, 'nan': np.nan, 'None': np.nan})

    # 4. Detect and fix weird date formats
    date_cols = []
    for col in list(df.select_dtypes(include=['object']).columns):
        if any(keyword in col.lower() for keyword in ['date', 'time', 'dob', 'created', 'updated']):
            df[col] = pd.to_datetime(df[col], format='mixed', errors='coerce')
            if df[col].notnull().sum() > 0:
                date_cols.append(col)
        else:
            sample = df[col].dropna().head(10)
            if not sample.empty:
                try:
                    parsed_sample = pd.to_datetime(sample, format='mixed', errors='coerce')
                    if parsed_sample.notnull().mean() > 0.5:
                        df[col] = pd.to_datetime(df[col], format='mixed', errors='coerce')
                        if df[col].notnull().sum() > 0:
                            date_cols.append(col)
                except Exception:
                    pass

    # 5. Handle remaining missing values
    numeric_cols = list(df.select_dtypes(include=[np.number]).columns)
    for col in numeric_cols:
        if df[col].isnull().any():
            df[col] = df[col].fillna(df[col].median())

    cat_cols = list(df.select_dtypes(include=['object', 'category']).columns)
    for col in cat_cols:
        if df[col].isnull().any():
            mode_val = df[col].mode()
            if not mode_val.empty:
                df[col] = df[col].fillna(mode_val[0])
            else:
                df[col] = df[col].fillna('Unknown')

    # ── Generate chart_data for the frontend ──
    chart_data = generate_chart_data(df, numeric_cols, cat_cols, date_cols)

    # ── Generate numeric stats for AI KPIs ──
    numeric_stats = {}
    for col in numeric_cols[:6]:
        numeric_stats[col] = {
            "sum": _safe_number(df[col].sum()),
            "mean": _safe_number(df[col].mean()),
            "min": _safe_number(df[col].min()),
            "max": _safe_number(df[col].max()),
        }

    columns_info = {}
    for col in df.columns:
        columns_info[col] = str(df[col].dtype)

    summary = {
        "filename": filename,
        "row_count": len(df),
        "column_count": len(df.columns),
        "columns": columns_info,
        "missing_values_after_cleaning": int(df.isnull().sum().sum()),
        "dropped_columns": list(cols_to_drop),
        "numeric_stats": numeric_stats,
    }

    return df, summary, chart_data


def generate_chart_data(
    df: pd.DataFrame,
    numeric_cols: List[str],
    cat_cols: List[str],
    date_cols: List[str],
) -> Dict[str, Any]:
    """
    Automatically generates chart-ready data from the cleaned DataFrame.
    Returns 3 chart datasets:
      - area_chart: time-series or first numeric column trend
      - bar_chart: top categories from the first categorical column
      - pie_chart: distribution from a categorical column
    """
    result: Dict[str, Any] = {
        "area_chart": {"label": "", "title": "", "data": []},
        "bar_chart":  {"label": "", "title": "", "data": []},
        "pie_chart":  {"label": "", "title": "", "data": [], "colors": ["#0a0a0a", "#525252", "#a3a3a3", "#d4d4d4", "#e5e5e5"]},
    }

    # ── Area Chart: Time-series if a date column exists ──
    if date_cols and numeric_cols:
        date_col = date_cols[0]
        value_col = numeric_cols[0]
        ts = df[[date_col, value_col]].dropna()
        ts = ts.sort_values(date_col)
        # Group by month if enough data, else by the raw date
        if len(ts) > 30:
            ts['_period'] = ts[date_col].dt.to_period('M').astype(str)
            grouped = ts.groupby('_period')[value_col].sum().reset_index()
            grouped.columns = ['name', 'value']
        else:
            grouped = ts.copy()
            grouped['name'] = ts[date_col].dt.strftime('%b %d')
            grouped['value'] = ts[value_col]
            grouped = grouped[['name', 'value']]

        result["area_chart"] = {
            "label": f"{value_col.upper()} · OVER TIME",
            "title": f"{value_col} Trend",
            "data": grouped.head(12).to_dict(orient='records'),
        }
    elif numeric_cols:
        # Fallback: just plot the first numeric column as an index chart
        col = numeric_cols[0]
        data = [{"name": str(i+1), "value": _safe_number(v)} for i, v in enumerate(df[col].head(20))]
        result["area_chart"] = {
            "label": f"{col.upper()} · DISTRIBUTION",
            "title": f"{col} Values",
            "data": data,
        }

    # ── Bar Chart: Top values from a categorical column ──
    if cat_cols:
        col = cat_cols[0]
        counts = df[col].value_counts().head(7)
        data = [{"name": str(k)[:20], "value": int(v)} for k, v in counts.items()]
        result["bar_chart"] = {
            "label": f"{col.upper()} · TOP CATEGORIES",
            "title": f"{col} Breakdown",
            "data": data,
        }
    elif numeric_cols and len(numeric_cols) >= 2:
        # Fallback: bin the second numeric column
        col = numeric_cols[1]
        binned = pd.cut(df[col], bins=7)
        counts = binned.value_counts().sort_index()
        data = [{"name": str(interval)[:15], "value": int(count)} for interval, count in counts.items()]
        result["bar_chart"] = {
            "label": f"{col.upper()} · DISTRIBUTION",
            "title": f"{col} Histogram",
            "data": data,
        }

    # ── Pie Chart: Distribution of a categorical column ──
    pie_col = cat_cols[1] if len(cat_cols) > 1 else (cat_cols[0] if cat_cols else None)
    if pie_col:
        counts = df[pie_col].value_counts().head(5)
        total = counts.sum()
        data = [
            {"name": str(k)[:20], "value": int(v), "pct": f"{int(v/total*100)}%"}
            for k, v in counts.items()
        ]
        result["pie_chart"] = {
            "label": f"{pie_col.upper()} · SPLIT",
            "title": f"{pie_col} Distribution",
            "data": data,
            "colors": ["#0a0a0a", "#525252", "#a3a3a3", "#d4d4d4", "#e5e5e5"][:len(data)],
        }

    return result


def _safe_number(val) -> float:
    """Convert numpy types to Python float, handle NaN/Inf."""
    if pd.isna(val) or np.isinf(val):
        return 0.0
    return round(float(val), 2)
