import pandas as pd
import numpy as np
import os
from typing import Dict, Any, Tuple, List

def clean_and_summarize(file_path: str, filename: str) -> Tuple[pd.DataFrame, Dict[str, Any], Dict[str, Any]]:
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

    alerts = get_outliers_alerts(df, numeric_cols)

    summary = {
        "filename": filename,
        "row_count": len(df),
        "column_count": len(df.columns),
        "columns": columns_info,
        "missing_values_after_cleaning": int(df.isnull().sum().sum()),
        "dropped_columns": list(cols_to_drop),
        "numeric_stats": numeric_stats,
        "alerts": alerts,
    }

    return df, summary, chart_data


def analyze_file(file_path: str, filename: str) -> Dict[str, Any]:
    """
    Phase 1: Read file and return a pre-cleaning analysis report
    without modifying the data. Shows missing values, types,
    and suggested strategies per column.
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

    total_rows = len(df)
    columns_analysis: List[Dict[str, Any]] = []

    for col in df.columns:
        missing_count = int(df[col].isnull().sum())
        missing_pct = round(missing_count / total_rows * 100, 1) if total_rows > 0 else 0
        dtype = str(df[col].dtype)
        unique_count = int(df[col].nunique())

        # Determine type category
        if dtype in ('int64', 'float64', 'int32', 'float32'):
            type_cat = "numeric"
        elif 'datetime' in dtype:
            type_cat = "date"
        else:
            type_cat = "text"

        # Suggest best strategy
        if missing_pct > 50:
            suggested = "drop_column"
        elif missing_pct == 0:
            suggested = "none"
        elif type_cat == "numeric":
            suggested = "median"
        elif type_cat == "text":
            suggested = "mode"
        else:
            suggested = "drop_rows"

        # Sample values
        sample_vals = df[col].dropna().head(5).astype(str).tolist()

        columns_analysis.append({
            "name": col,
            "dtype": dtype,
            "type_category": type_cat,
            "total_rows": total_rows,
            "missing_count": missing_count,
            "missing_pct": missing_pct,
            "unique_count": unique_count,
            "suggested_strategy": suggested,
            "sample_values": sample_vals,
        })

    # Duplicate info
    duplicate_count = int(df.duplicated().sum())

    return {
        "filename": filename,
        "total_rows": total_rows,
        "total_columns": len(df.columns),
        "duplicate_rows": duplicate_count,
        "columns": columns_analysis,
    }


def clean_with_strategy(
    file_path: str,
    filename: str,
    strategies: Dict[str, str],
    column_renames: Dict[str, str] | None = None,
) -> Tuple[pd.DataFrame, Dict[str, Any], Dict[str, Any]]:
    """
    Phase 2: Clean data using user-specified strategies per column.
    strategies: { "column_name": "mean"|"median"|"mode"|"drop_rows"|"drop_column"|"none" }
    column_renames: { "old_name": "new_name" } - optional column renaming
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

    # 2. Apply per-column strategies
    columns_to_drop = []
    for col, strategy in strategies.items():
        if col not in df.columns:
            continue

        if strategy == "drop_column":
            columns_to_drop.append(col)
        elif strategy == "drop_rows":
            df = df.dropna(subset=[col])
        elif strategy == "mean":
            if pd.api.types.is_numeric_dtype(df[col]):
                df[col] = df[col].fillna(df[col].mean())
        elif strategy == "median":
            if pd.api.types.is_numeric_dtype(df[col]):
                df[col] = df[col].fillna(df[col].median())
        elif strategy == "mode":
            mode_val = df[col].mode()
            if not mode_val.empty:
                df[col] = df[col].fillna(mode_val[0])
            else:
                df[col] = df[col].fillna("غير محدد")
        # "none" = do nothing

    if columns_to_drop:
        df = df.drop(columns=columns_to_drop, errors='ignore')

    # 3. Clean strings
    string_cols = df.select_dtypes(include=['object', 'string']).columns
    for col in string_cols:
        mask = df[col].notnull()
        df.loc[mask, col] = df.loc[mask, col].astype(str).str.strip()
        df.loc[mask, col] = df.loc[mask, col].str.replace(r'\s+', ' ', regex=True)
        df[col] = df[col].replace({'': np.nan, 'nan': np.nan, 'None': np.nan})

    # 4. Detect dates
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

    # 5. Rename columns if requested
    if column_renames:
        valid_renames = {k: v for k, v in column_renames.items() if k in df.columns and v.strip()}
        if valid_renames:
            df = df.rename(columns=valid_renames)

    # 6. Generate chart data and summary
    numeric_cols = list(df.select_dtypes(include=[np.number]).columns)
    cat_cols = list(df.select_dtypes(include=['object', 'category']).columns)
    chart_data = generate_chart_data(df, numeric_cols, cat_cols, date_cols)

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

    dropped_cols = [c for c in columns_to_drop if c not in df.columns]

    alerts = get_outliers_alerts(df, numeric_cols)

    summary = {
        "filename": filename,
        "row_count": len(df),
        "column_count": len(df.columns),
        "columns": columns_info,
        "missing_values_after_cleaning": int(df.isnull().sum().sum()),
        "dropped_columns": dropped_cols,
        "numeric_stats": numeric_stats,
        "alerts": alerts,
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


def get_outliers_alerts(df: pd.DataFrame, numeric_cols: List[str]) -> List[Dict[str, str]]:
    """Detect outliers using IQR method for numerical columns and generate alerts."""
    alerts = []
    for col in numeric_cols:
        # Ignore columns with very few unique values (likely categorical disguised as numeric)
        if df[col].nunique() < 10:
            continue
        Q1 = df[col].quantile(0.25)
        Q3 = df[col].quantile(0.75)
        IQR = Q3 - Q1
        lower_bound = Q1 - 1.5 * IQR
        upper_bound = Q3 + 1.5 * IQR
        outliers_count = int(((df[col] < lower_bound) | (df[col] > upper_bound)).sum())
        
        # Only alert if there is a significant number of outliers, but not too many (e.g., > 0 and < 5% of data)
        if outliers_count > 0 and outliers_count < (len(df) * 0.05):
            alerts.append({
                "type": "outlier",
                "message": f"تم اكتشاف {outliers_count} قيم شاذة (Outliers) محتملة في عمود '{col}'"
            })
    return alerts


def build_custom_chart(
    file_path: str,
    x_column: str,
    y_column: str,
    chart_type: str,
    aggregation: str
) -> Dict[str, Any]:
    """
    Builds a custom chart dataset based on user parameters.
    """
    if not os.path.exists(file_path):
        raise ValueError("File not found")

    try:
        if file_path.endswith('.csv'):
            df = pd.read_csv(file_path)
        elif file_path.endswith(('.xls', '.xlsx')):
            df = pd.read_excel(file_path)
        else:
            raise ValueError("Unsupported file format")
    except Exception as e:
        raise ValueError(f"Error reading file: {str(e)}")

    if x_column not in df.columns:
        raise ValueError(f"Column {x_column} not found in dataset")
        
    if y_column and y_column not in df.columns:
        raise ValueError(f"Column {y_column} not found in dataset")

    # Handle aggregation
    if aggregation == "none" or not y_column:
        if y_column:
            # Just take the first 100 rows for performance
            plot_df = df[[x_column, y_column]].dropna().head(100)
            data = [{"name": str(row[x_column]), "value": _safe_number(row[y_column])} for _, row in plot_df.iterrows()]
        else:
            # If no Y column, just count frequencies of X
            counts = df[x_column].value_counts().head(20)
            data = [{"name": str(k), "value": int(v)} for k, v in counts.items()]
    else:
        # Group by X and aggregate Y
        grouped = df.groupby(x_column)[y_column]
        if aggregation == "sum":
            agg_res = grouped.sum()
        elif aggregation == "mean":
            agg_res = grouped.mean()
        elif aggregation == "count":
            agg_res = grouped.count()
        elif aggregation == "min":
            agg_res = grouped.min()
        elif aggregation == "max":
            agg_res = grouped.max()
        else:
            agg_res = grouped.sum()
            
        # Sort and take top 50 if it's too large
        agg_res = agg_res.sort_values(ascending=False).head(50)
        data = [{"name": str(k), "value": _safe_number(v)} for k, v in agg_res.items()]

    return {
        "chart_type": chart_type,
        "label": f"{y_column or 'COUNT'} BY {x_column} ({aggregation.upper()})",
        "title": f"Custom {chart_type.capitalize()} Chart",
        "data": data,
        "colors": ["var(--color-fg)", "var(--color-fg-muted)", "var(--color-border-strong)", "#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6"]
    }
