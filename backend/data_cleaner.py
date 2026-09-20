import pandas as pd
import numpy as np
import os
import re
from typing import Dict, Any, Tuple, List, Optional

HINDI_TO_ARABIC_DIGITS = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')


def clean_arabic_text(text: str) -> str:
    """Normalize Arabic text: Hindi numerals, Tashkeel, Alef variants."""
    if not isinstance(text, str):
        return text
    # Replace hindi numerals (١، ٢، ٣...) with standard numerals (1, 2, 3...)
    text = text.translate(HINDI_TO_ARABIC_DIGITS)
    # Strip Tashkeel / diacritics
    text = re.sub(r'[\u064B-\u065F\u0670]', '', text)
    # Normalize Alef forms (أ, إ, آ -> ا)
    text = re.sub(r'[إأآ]', 'ا', text)
    return text


def load_dataframe(file_path: str, filename: str) -> pd.DataFrame:
    """
    Robust reader for CSV and Excel files with encoding auto-detection
    and delimiter sniffing, supporting Arabic Excel exports (windows-1256, utf-8-sig).
    """
    if filename.lower().endswith(('.xls', '.xlsx')):
        return pd.read_excel(file_path)

    if not filename.lower().endswith('.csv'):
        raise ValueError("صيغة الملف غير مدعومة. يرجى رفع ملف CSV أو Excel.")

    # List of candidate encodings ordered by likelihood for Arabic & UTF data
    candidate_encodings = ['utf-8-sig', 'utf-8', 'windows-1256', 'cp1256', 'iso-8859-6', 'latin1']

    # Detect encoding hint using chardet if available
    try:
        import chardet
        with open(file_path, 'rb') as f:
            raw_chunk = f.read(25000)
            detected = chardet.detect(raw_chunk)
            if detected and detected.get('encoding'):
                enc = detected['encoding'].lower()
                if enc not in [c.lower() for c in candidate_encodings]:
                    candidate_encodings.insert(0, enc)
    except Exception:
        pass

    last_error = None
    for encoding in candidate_encodings:
        try:
            # First try auto-detecting separator (comma, semicolon, tab) with python engine
            df = pd.read_csv(file_path, encoding=encoding, sep=None, engine='python')
            if df.shape[1] > 0:
                return df
        except Exception as err:
            last_error = err
            try:
                # Fallback to standard C parser with default comma
                df = pd.read_csv(file_path, encoding=encoding)
                if df.shape[1] > 0:
                    return df
            except Exception:
                continue

    raise ValueError(f"تعذر قراءة ملف CSV. تأكد من سلامة تنسيق وترميز الملف. تفاصيل: {last_error}")


def parse_currency_and_percentages(df: pd.DataFrame) -> pd.DataFrame:
    """
    Detects string columns that represent monetary values (e.g. '1,500 SAR', '250 ر.س')
    or percentages ('14.5%') and converts them into numeric float columns.
    """
    for col in list(df.select_dtypes(include=['object', 'string']).columns):
        sample = df[col].dropna().head(30)
        if sample.empty:
            continue

        # Regex pattern matching currency values or percentages
        pattern = r'^\s*[\$€£¥]?\s*[\d,]+(?:\.\d+)?\s*(?:SAR|USD|EUR|ر\.س|ريال|%|درهم|AED)?\s*$'
        matches = sample.astype(str).str.match(pattern)
        if matches.mean() >= 0.7:
            try:
                cleaned_series = (
                    df[col].astype(str)
                    .str.replace(r'[^\d.-]', '', regex=True)
                )
                numeric_converted = pd.to_numeric(cleaned_series, errors='coerce')
                # If majority successfully converted to numeric, replace column
                if numeric_converted.notnull().mean() >= 0.7:
                    df[col] = numeric_converted
            except Exception:
                pass
    return df


def clean_and_summarize(file_path: str, filename: str) -> Tuple[pd.DataFrame, Dict[str, Any], Dict[str, Any]]:
    """
    Reads a CSV or Excel file (up to 50MB as enforced by the server),
    cleans the data, and returns a summary + chart_data for the frontend.
    """
    df = load_dataframe(file_path, filename)

    # 1. Drop complete duplicates
    df = df.drop_duplicates()

    # 2. Drop columns with > 50% missing values
    threshold = 0.5
    missing_ratio = df.isnull().mean()
    cols_to_drop = missing_ratio[missing_ratio > threshold].index
    df = df.drop(columns=cols_to_drop)

    # 3. Clean corrupted strings and normalize Arabic
    string_cols = df.select_dtypes(include=['object', 'string']).columns
    for col in string_cols:
        mask = df[col].notnull()
        df.loc[mask, col] = df.loc[mask, col].astype(str).str.strip()
        df.loc[mask, col] = df.loc[mask, col].str.replace(r'\s+', ' ', regex=True)
        # Arabic normalization
        df.loc[mask, col] = df.loc[mask, col].apply(clean_arabic_text)
        df[col] = df[col].replace({'': np.nan, 'nan': np.nan, 'None': np.nan})

    # 4. Currency and percentage auto-detection
    df = parse_currency_and_percentages(df)

    # 5. Detect and fix date formats
    date_cols = []
    for col in list(df.select_dtypes(include=['object']).columns):
        if any(keyword in col.lower() for keyword in ['date', 'time', 'dob', 'created', 'updated', 'تاريخ', 'وقت']):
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

    # 6. Handle remaining missing values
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
                df[col] = df[col].fillna('غير محدد')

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
    df = load_dataframe(file_path, filename)
    total_rows = len(df)
    columns_analysis: List[Dict[str, Any]] = []

    for col in df.columns:
        missing_count = int(df[col].isnull().sum())
        missing_pct = round(missing_count / total_rows * 100, 1) if total_rows > 0 else 0
        dtype = str(df[col].dtype)
        unique_count = int(df[col].nunique())

        if dtype in ('int64', 'float64', 'int32', 'float32'):
            type_cat = "numeric"
        elif 'datetime' in dtype:
            type_cat = "date"
        else:
            type_cat = "text"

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
    column_renames: Optional[Dict[str, str]] = None,
) -> Tuple[pd.DataFrame, Dict[str, Any], Dict[str, Any]]:
    """
    Phase 2: Clean data using user-specified strategies per column.
    strategies: { "column_name": "mean"|"median"|"mode"|"drop_rows"|"drop_column"|"none" }
    column_renames: { "old_name": "new_name" } - optional column renaming
    """
    df = load_dataframe(file_path, filename)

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

    if columns_to_drop:
        df = df.drop(columns=columns_to_drop, errors='ignore')

    # 3. Clean strings & Arabic normalization
    string_cols = df.select_dtypes(include=['object', 'string']).columns
    for col in string_cols:
        mask = df[col].notnull()
        df.loc[mask, col] = df.loc[mask, col].astype(str).str.strip()
        df.loc[mask, col] = df.loc[mask, col].str.replace(r'\s+', ' ', regex=True)
        df.loc[mask, col] = df.loc[mask, col].apply(clean_arabic_text)
        df[col] = df[col].replace({'': np.nan, 'nan': np.nan, 'None': np.nan})

    # 4. Currency and percentage auto-detection
    df = parse_currency_and_percentages(df)

    # 5. Detect dates
    date_cols = []
    for col in list(df.select_dtypes(include=['object']).columns):
        if any(keyword in col.lower() for keyword in ['date', 'time', 'dob', 'created', 'updated', 'تاريخ', 'وقت']):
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

    # 6. Rename columns if requested
    if column_renames:
        valid_renames = {k: v for k, v in column_renames.items() if k in df.columns and v.strip()}
        if valid_renames:
            df = df.rename(columns=valid_renames)

    # 7. Generate chart data and summary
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
    Returns 3 chart datasets: area_chart, bar_chart, and pie_chart.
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
        ts = df[[date_col, value_col]].dropna().sort_values(date_col)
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
            "label": f"{value_col.upper()} · عَبْرَ الوَقْت",
            "title": f"اتجاه {value_col}",
            "data": grouped.head(12).to_dict(orient='records'),
        }
    elif numeric_cols:
        col = numeric_cols[0]
        data = [{"name": str(i+1), "value": _safe_number(v)} for i, v in enumerate(df[col].head(20))]
        result["area_chart"] = {
            "label": f"{col.upper()} · التوزيع",
            "title": f"قيم {col}",
            "data": data,
        }

    # ── Bar Chart: Top values from a categorical column ──
    if cat_cols:
        col = cat_cols[0]
        counts = df[col].value_counts().head(7)
        data = [{"name": str(k)[:20], "value": int(v)} for k, v in counts.items()]
        result["bar_chart"] = {
            "label": f"{col.upper()} · الفئات الأعلى",
            "title": f"توزيع {col}",
            "data": data,
        }
    elif numeric_cols and len(numeric_cols) >= 2:
        col = numeric_cols[1]
        binned = pd.cut(df[col], bins=7)
        counts = binned.value_counts().sort_index()
        data = [{"name": str(interval)[:15], "value": int(count)} for interval, count in counts.items()]
        result["bar_chart"] = {
            "label": f"{col.upper()} · التوزيع الإحصائي",
            "title": f"مدرج {col}",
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
            "label": f"{pie_col.upper()} · الحصص",
            "title": f"توزيع {pie_col}",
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
        if df[col].nunique() < 10:
            continue
        Q1 = df[col].quantile(0.25)
        Q3 = df[col].quantile(0.75)
        IQR = Q3 - Q1
        lower_bound = Q1 - 1.5 * IQR
        upper_bound = Q3 + 1.5 * IQR
        outliers_count = int(((df[col] < lower_bound) | (df[col] > upper_bound)).sum())
        
        if outliers_count > 0:
            if outliers_count >= (len(df) * 0.05):
                msg = f"تم اكتشاف {outliers_count} قيمة شاذة ({round(outliers_count/len(df)*100, 1)}%) في عمود '{col}' - نسبة مرتفعة"
            else:
                msg = f"تم اكتشاف {outliers_count} قيم شاذة محتملة في عمود '{col}'"
            alerts.append({
                "type": "outlier",
                "message": msg
            })
    return alerts


def build_custom_chart(
    file_path: str,
    x_column: str,
    y_column: Optional[str],
    chart_type: str,
    aggregation: str
) -> Dict[str, Any]:
    """
    Builds a custom chart dataset based on user parameters.
    """
    if not os.path.exists(file_path):
        raise ValueError("الملف غير موجود")

    df = load_dataframe(file_path, os.path.basename(file_path))

    if x_column not in df.columns:
        raise ValueError(f"العمود {x_column} غير موجود في البيانات")
        
    if y_column and y_column not in df.columns:
        raise ValueError(f"العمود {y_column} غير موجود في البيانات")

    if aggregation == "none" or not y_column:
        if y_column:
            plot_df = df[[x_column, y_column]].dropna().head(100)
            data = [{"name": str(row[x_column]), "value": _safe_number(row[y_column])} for _, row in plot_df.iterrows()]
        else:
            counts = df[x_column].value_counts().head(20)
            data = [{"name": str(k), "value": int(v)} for k, v in counts.items()]
    else:
        if y_column and aggregation in ["sum", "mean"]:
            if not pd.api.types.is_numeric_dtype(df[y_column]):
                df[y_column] = pd.to_numeric(df[y_column], errors='coerce')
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
            
        agg_res = agg_res.sort_values(ascending=False).head(50)
        data = [{"name": str(k), "value": _safe_number(v)} for k, v in agg_res.items()]

    return {
        "chart_type": chart_type,
        "label": f"{y_column or 'العدد'} حسب {x_column} ({aggregation.upper()})",
        "title": f"مخطط {chart_type}",
        "data": data,
        "colors": ["#4f46e5", "#8b5cf6", "#ec4899", "#f43f5e", "#f59e0b", "#10b981", "#3b82f6", "#ef4444"]
    }


def execute_dataset_query(file_path: str, sql_query: str) -> Dict[str, Any]:
    """
    Executes a read-only SQL query against the dataset using DuckDB in-memory.
    Table is registered as 'data'.
    """
    import duckdb

    # Security check: only allow SELECT queries
    cleaned_query = sql_query.strip()
    forbidden = ["INSERT", "UPDATE", "DELETE", "DROP", "ALTER", "CREATE", "ATTACH", "COPY", "EXPORT", "PRAGMA"]
    query_upper = cleaned_query.upper()
    for word in forbidden:
        if re.search(rf'\b{word}\b', query_upper):
            raise ValueError(f"الاستعلام يحتوي على عمليات غير مسموح بها: {word}")

    con = duckdb.connect(database=':memory:')
    con.execute("SET enable_external_access = false")
    try:
        df = load_dataframe(file_path, os.path.basename(file_path))
        con.register("data", df)
        
        # Enforce limit if not provided
        if "LIMIT" not in query_upper:
            cleaned_query += " LIMIT 50"
            
        rel = con.execute(cleaned_query)
        res_df = rel.df()

        # Enforce hard cap of 500 rows on query results so nobody can execute DoS with huge LIMIT
        if len(res_df) > 500:
            res_df = res_df.head(500)
        
        # Safe JSON conversions for NaN/Inf
        res_df = res_df.replace({np.nan: None, np.inf: None, -np.inf: None})
        
        return {
            "columns": list(res_df.columns),
            "rows": res_df.to_dict(orient="records"),
            "row_count": len(res_df)
        }
    finally:
        con.close()

