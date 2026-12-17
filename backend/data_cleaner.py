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


def _detect_and_parse_dates(df: pd.DataFrame) -> Tuple[pd.DataFrame, List[str]]:
    """Detect existing datetime columns and parse string date columns reliably."""
    date_cols: List[str] = []
    date_keywords = ['date', 'time', 'dob', 'created', 'updated', 'تاريخ', 'وقت', 'شهر', 'سنة']

    for col in list(df.columns):
        if pd.api.types.is_datetime64_any_dtype(df[col]):
            if df[col].notnull().sum() > 0:
                date_cols.append(col)
            continue

        if not (pd.api.types.is_object_dtype(df[col]) or pd.api.types.is_string_dtype(df[col])):
            continue

        non_null = df[col].dropna()
        if non_null.empty:
            continue

        # Skip values that look purely numeric (to avoid parsing plain numbers as 1970 timestamps)
        sample = non_null.head(15).astype(str)
        if sample.str.match(r'^-?\d+(?:\.\d+)?$').mean() > 0.5:
            continue

        has_date_keyword = any(kw in str(col).lower() for kw in date_keywords)
        if has_date_keyword:
            parsed = pd.to_datetime(df[col], format='mixed', errors='coerce')
            if parsed.notnull().mean() >= 0.5 and parsed.notnull().sum() > 0:
                df[col] = parsed
                date_cols.append(col)
        else:
            try:
                parsed_sample = pd.to_datetime(sample, format='mixed', errors='coerce')
                if parsed_sample.notnull().mean() >= 0.7:
                    parsed_full = pd.to_datetime(df[col], format='mixed', errors='coerce')
                    if parsed_full.notnull().mean() >= 0.6 and parsed_full.notnull().sum() > 0:
                        df[col] = parsed_full
                        date_cols.append(col)
            except Exception:
                pass

    return df, date_cols


def _is_id_like_column(df: pd.DataFrame, col: str) -> bool:
    """Heuristic to identify ID / serial index columns that shouldn't be primary chart metrics."""
    col_lower = str(col).lower().strip()
    id_keywords = ['id', 'uuid', 'code', 'index', 'serial', 'رقم', 'معرف', 'كود', 'تسلسل']
    if col_lower == 'id' or any(col_lower.endswith(f'_{k}') or col_lower.startswith(f'{k}_') for k in ['id', 'code']):
        return True
    if any(kw in col_lower for kw in id_keywords) and df[col].nunique() >= len(df) * 0.85:
        return True
    s = df[col].dropna()
    if len(s) >= 10 and pd.api.types.is_integer_dtype(s) and s.nunique() == len(df):
        if s.is_monotonic_increasing and (s.diff().dropna() == 1).all():
            return True
    return False


def _is_rate_or_average_column(col: str) -> bool:
    """Check if a numeric column represents a rate, ratio, price, or average (better aggregated by mean)."""
    col_lower = str(col).lower()
    rate_keywords = [
        'rate', 'ratio', 'pct', 'percent', 'avg', 'average', 'mean', 'price', 'score', 'margin', 'duration',
        'نسبة', 'معدل', 'متوسط', 'سعر', 'تقييم', 'مدة', 'درجة', 'كفاءة'
    ]
    return any(kw in col_lower for kw in rate_keywords)


def _compute_numeric_stats(df: pd.DataFrame, numeric_cols: List[str]) -> Dict[str, Dict[str, Any]]:
    """Compute comprehensive descriptive statistics for numeric columns."""
    numeric_stats: Dict[str, Dict[str, Any]] = {}
    for col in numeric_cols[:15]:
        s = pd.to_numeric(df[col], errors='coerce').dropna()
        if s.empty:
            continue
        q1 = float(s.quantile(0.25))
        median = float(s.median())
        q3 = float(s.quantile(0.75))
        iqr = q3 - q1
        mean = float(s.mean())
        std = float(s.std(ddof=1)) if len(s) > 1 else 0.0
        var = float(s.var(ddof=1)) if len(s) > 1 else 0.0
        skew = float(s.skew()) if len(s) > 2 and std > 0 else 0.0
        cv_pct = (std / abs(mean) * 100.0) if abs(mean) > 1e-9 else 0.0

        # Outlier bounds: IQR with MAD fallback when IQR == 0
        if iqr > 0:
            lower_bound = q1 - 1.5 * iqr
            upper_bound = q3 + 1.5 * iqr
            outliers_count = int(((s < lower_bound) | (s > upper_bound)).sum())
        else:
            mad = float(np.median(np.abs(s - median)))
            if mad > 0:
                mod_z = 0.6745 * (s - median) / mad
                outliers_count = int((np.abs(mod_z) > 3.5).sum())
                lower_bound = median - (3.5 * mad / 0.6745)
                upper_bound = median + (3.5 * mad / 0.6745)
            else:
                outliers_count = 0
                lower_bound = float(s.min())
                upper_bound = float(s.max())

        outlier_pct = round(outliers_count / len(s) * 100, 2) if len(s) > 0 else 0.0

        numeric_stats[col] = {
            "count": int(len(s)),
            "sum": _safe_number(s.sum()),
            "mean": _safe_number(mean),
            "median": _safe_number(median),
            "std": _safe_number(std),
            "variance": _safe_number(var),
            "min": _safe_number(s.min()),
            "q1": _safe_number(q1),
            "q3": _safe_number(q3),
            "max": _safe_number(s.max()),
            "iqr": _safe_number(iqr),
            "skewness": _safe_number(skew),
            "cv_pct": _safe_number(cv_pct),
            "outlier_count": outliers_count,
            "outlier_pct": outlier_pct,
            "lower_bound": _safe_number(lower_bound),
            "upper_bound": _safe_number(upper_bound),
        }
    return numeric_stats


def _compute_correlations(df: pd.DataFrame, numeric_cols: List[str]) -> Dict[str, Any]:
    """Compute Pearson correlation matrix and top correlated pairs among non-ID numeric columns."""
    analysis_cols = [c for c in numeric_cols if not _is_id_like_column(df, c) and df[c].nunique() > 1][:10]
    if len(analysis_cols) < 2:
        return {"columns": analysis_cols, "matrix": {}, "top_pairs": []}

    corr_df = df[analysis_cols].corr(method='pearson').fillna(0.0)
    matrix: Dict[str, Dict[str, float]] = {}
    pairs: List[Dict[str, Any]] = []

    for i, col_a in enumerate(analysis_cols):
        matrix[col_a] = {}
        for j, col_b in enumerate(analysis_cols):
            r_val = round(float(corr_df.loc[col_a, col_b]), 3)
            if np.isnan(r_val) or np.isinf(r_val):
                r_val = 0.0
            matrix[col_a][col_b] = r_val
            if j > i:
                abs_r = abs(r_val)
                if abs_r >= 0.8:
                    strength = "قوي جداً"
                elif abs_r >= 0.6:
                    strength = "قوي"
                elif abs_r >= 0.4:
                    strength = "متوسط"
                else:
                    strength = "ضعيف"
                direction = "طردي" if r_val >= 0 else "عكسي"
                pairs.append({
                    "col_a": col_a,
                    "col_b": col_b,
                    "r": r_val,
                    "abs_r": round(abs_r, 3),
                    "direction": direction,
                    "strength": strength,
                })

    pairs.sort(key=lambda item: item["abs_r"], reverse=True)
    return {
        "columns": analysis_cols,
        "matrix": matrix,
        "top_pairs": pairs[:8],
    }


def _compute_data_quality_metrics(
    initial_rows: int,
    initial_cols: int,
    missing_before: int,
    missing_after: int,
    duplicates_removed: int,
    dropped_cols: List[str],
    df: pd.DataFrame,
    numeric_cols: List[str],
    cat_cols: List[str],
    date_cols: List[str],
    numeric_stats: Dict[str, Dict[str, Any]],
) -> Dict[str, Any]:
    """Compute a transparent, formula-based 6-axis scientific quality profile."""
    initial_cells = max(initial_rows * max(initial_cols, 1), 1)
    raw_completeness = round(max(0.0, min(100.0, (1.0 - missing_before / initial_cells) * 100.0)), 1)
    post_cells = max(len(df) * max(len(df.columns), 1), 1)
    post_completeness = round(max(0.0, min(100.0, (1.0 - missing_after / post_cells) * 100.0)), 1)

    duplicate_ratio = duplicates_removed / max(initial_rows, 1)
    uniqueness = round(max(0.0, min(100.0, (1.0 - duplicate_ratio) * 100.0)), 1)

    # Validity: share of numeric cells falling inside statistical bounds (non-outliers)
    total_num_cells = sum(s["count"] for s in numeric_stats.values())
    total_outliers = sum(s["outlier_count"] for s in numeric_stats.values())
    if total_num_cells > 0:
        validity = round(max(0.0, min(100.0, (1.0 - total_outliers / total_num_cells) * 100.0)), 1)
    else:
        validity = 100.0

    # Consistency: penalize dropped columns and extreme skewness (> 2.5)
    dropped_ratio = len(dropped_cols) / max(initial_cols, 1)
    highly_skewed = sum(1 for s in numeric_stats.values() if abs(s.get("skewness", 0.0)) > 2.5)
    skew_penalty = (highly_skewed / max(len(numeric_stats), 1)) * 12.0 if numeric_stats else 0.0
    consistency = round(max(20.0, min(100.0, 100.0 - dropped_ratio * 45.0 - skew_penalty - (missing_after / post_cells) * 30.0)), 1)

    # Richness / Analytical readiness: column count, sample size sufficiency, and type diversity
    type_diversity = sum([1 if numeric_cols else 0, 1 if cat_cols else 0, 1 if date_cols else 0])
    sample_score = min(1.0, len(df) / 200.0) * 35.0
    col_score = min(1.0, len(df.columns) / 8.0) * 35.0
    diversity_score = (type_diversity / 3.0) * 30.0
    richness = round(max(15.0, min(100.0, sample_score + col_score + diversity_score)), 1)

    # Overall Reliability: weighted composite
    overall = round(
        raw_completeness * 0.25 +
        uniqueness * 0.20 +
        validity * 0.20 +
        consistency * 0.20 +
        richness * 0.15,
        1
    )

    axes = [
        {"subject": "اكتمال البيانات", "value": int(round(raw_completeness)), "fullMark": 100, "detail": f"نسبة القيم غير المفقودة أصلاً ({raw_completeness}%)"},
        {"subject": "تفرد السجلات", "value": int(round(uniqueness)), "fullMark": 100, "detail": f"سجلات غير مكررة ({uniqueness}%)"},
        {"subject": "سلامة التوزيع", "value": int(round(validity)), "fullMark": 100, "detail": f"خلو من القيم الشاذة ({validity}%)"},
        {"subject": "اتساق البنية", "value": int(round(consistency)), "fullMark": 100, "detail": f"استقرار الأنواع والأعمدة ({consistency}%)"},
        {"subject": "الشمولية التحليلية", "value": int(round(richness)), "fullMark": 100, "detail": f"تنوع المتغيرات وحجم العينة ({richness}%)"},
        {"subject": "الموثوقية الكلية", "value": int(round(overall)), "fullMark": 100, "detail": f"المؤشر المركب لجودة البيانات ({overall}%)"},
    ]

    return {
        "overall_score": int(round(overall)),
        "raw_completeness": raw_completeness,
        "post_completeness": post_completeness,
        "uniqueness": uniqueness,
        "validity": validity,
        "consistency": consistency,
        "richness": richness,
        "axes": axes,
    }


def _build_columns_profile(
    df: pd.DataFrame,
    numeric_stats: Dict[str, Dict[str, Any]],
    missing_before_map: Dict[str, int],
) -> List[Dict[str, Any]]:
    """Build detailed per-column profile for Dashboard, Data Summary, and PDF Report."""
    profiles: List[Dict[str, Any]] = []
    total_rows = max(len(df), 1)

    for col in df.columns:
        dtype = str(df[col].dtype)
        missing_after = int(df[col].isnull().sum())
        missing_before = int(missing_before_map.get(col, missing_after))
        unique_count = int(df[col].nunique())

        if pd.api.types.is_numeric_dtype(df[col]):
            type_cat = "numeric"
            col_stats = numeric_stats.get(col)
            profiles.append({
                "name": col,
                "dtype": dtype,
                "type_category": type_cat,
                "unique_count": unique_count,
                "missing_before": missing_before,
                "missing_after": missing_after,
                "stats": col_stats,
            })
        elif pd.api.types.is_datetime64_any_dtype(df[col]):
            type_cat = "date"
            valid_dates = df[col].dropna()
            min_date = valid_dates.min().strftime('%Y-%m-%d') if not valid_dates.empty else None
            max_date = valid_dates.max().strftime('%Y-%m-%d') if not valid_dates.empty else None
            span_days = int((valid_dates.max() - valid_dates.min()).days) if len(valid_dates) >= 2 else 0
            profiles.append({
                "name": col,
                "dtype": dtype,
                "type_category": type_cat,
                "unique_count": unique_count,
                "missing_before": missing_before,
                "missing_after": missing_after,
                "min_date": min_date,
                "max_date": max_date,
                "span_days": span_days,
            })
        else:
            type_cat = "text"
            vc = df[col].dropna().astype(str).value_counts().head(5)
            top_values = [
                {
                    "name": str(k),
                    "count": int(v),
                    "pct": round(int(v) / total_rows * 100, 1),
                }
                for k, v in vc.items()
            ]
            profiles.append({
                "name": col,
                "dtype": dtype,
                "type_category": type_cat,
                "unique_count": unique_count,
                "missing_before": missing_before,
                "missing_after": missing_after,
                "top_values": top_values,
            })

    return profiles


def _finalize_cleaned_output(
    df: pd.DataFrame,
    filename: str,
    initial_rows: int,
    initial_cols: int,
    duplicates_removed: int,
    missing_before: int,
    missing_before_map: Dict[str, int],
    dropped_cols: List[str],
    date_cols: List[str],
) -> Tuple[pd.DataFrame, Dict[str, Any], Dict[str, Any]]:
    """Shared statistical profiling and chart generation after cleaning."""
    numeric_cols = list(df.select_dtypes(include=[np.number]).columns)
    cat_cols = [
        c for c in df.columns
        if c not in numeric_cols and c not in date_cols and not pd.api.types.is_datetime64_any_dtype(df[c])
    ]

    numeric_stats = _compute_numeric_stats(df, numeric_cols)
    correlations = _compute_correlations(df, numeric_cols)
    alerts = get_outliers_alerts(df, numeric_cols)
    quality_metrics = _compute_data_quality_metrics(
        initial_rows=initial_rows,
        initial_cols=initial_cols,
        missing_before=missing_before,
        missing_after=int(df.isnull().sum().sum()),
        duplicates_removed=duplicates_removed,
        dropped_cols=dropped_cols,
        df=df,
        numeric_cols=numeric_cols,
        cat_cols=cat_cols,
        date_cols=date_cols,
        numeric_stats=numeric_stats,
    )
    columns_profile = _build_columns_profile(df, numeric_stats, missing_before_map)

    chart_data = generate_chart_data(
        df=df,
        numeric_cols=numeric_cols,
        cat_cols=cat_cols,
        date_cols=date_cols,
        numeric_stats=numeric_stats,
        correlations=correlations,
        quality_metrics=quality_metrics,
    )

    columns_info = {col: str(df[col].dtype) for col in df.columns}
    missing_after = int(df.isnull().sum().sum())
    imputed_cells = max(0, missing_before - sum(missing_before_map.get(c, 0) for c in dropped_cols) - missing_after)

    summary = {
        "filename": filename,
        "row_count": len(df),
        "column_count": len(df.columns),
        "initial_row_count": initial_rows,
        "initial_column_count": initial_cols,
        "duplicate_rows_removed": duplicates_removed,
        "missing_values_before_cleaning": missing_before,
        "missing_values_after_cleaning": missing_after,
        "imputed_cells_count": imputed_cells,
        "columns": columns_info,
        "columns_profile": columns_profile,
        "dropped_columns": dropped_cols,
        "numeric_stats": numeric_stats,
        "correlations": correlations,
        "data_quality_metrics": quality_metrics,
        "alerts": alerts,
    }

    return df, summary, chart_data


def clean_and_summarize(file_path: str, filename: str) -> Tuple[pd.DataFrame, Dict[str, Any], Dict[str, Any]]:
    """
    Reads a CSV or Excel file (up to 50MB as enforced by the server),
    cleans the data, and returns a comprehensive statistical summary + accurate chart_data.
    """
    df = load_dataframe(file_path, filename)
    initial_rows = len(df)
    initial_cols = len(df.columns)
    missing_before = int(df.isnull().sum().sum())
    missing_before_map = {col: int(df[col].isnull().sum()) for col in df.columns}

    # 1. Drop complete duplicates
    df = df.drop_duplicates()
    duplicates_removed = initial_rows - len(df)

    # 2. Drop columns with > 50% missing values
    threshold = 0.5
    missing_ratio = df.isnull().mean()
    cols_to_drop = list(missing_ratio[missing_ratio > threshold].index)
    df = df.drop(columns=cols_to_drop)

    # 3. Clean corrupted strings and normalize Arabic
    string_cols = df.select_dtypes(include=['object', 'string']).columns
    for col in string_cols:
        mask = df[col].notnull()
        df.loc[mask, col] = df.loc[mask, col].astype(str).str.strip()
        df.loc[mask, col] = df.loc[mask, col].str.replace(r'\s+', ' ', regex=True)
        df.loc[mask, col] = df.loc[mask, col].apply(clean_arabic_text)
        df[col] = df[col].replace({'': np.nan, 'nan': np.nan, 'None': np.nan})

    # 4. Currency and percentage auto-detection
    df = parse_currency_and_percentages(df)

    # 5. Detect and fix date formats (handles both string dates and Excel datetime64)
    df, date_cols = _detect_and_parse_dates(df)

    # 6. Handle remaining missing values
    numeric_cols = list(df.select_dtypes(include=[np.number]).columns)
    for col in numeric_cols:
        if df[col].isnull().any():
            median_val = df[col].median()
            if pd.notna(median_val):
                df[col] = df[col].fillna(median_val)

    cat_cols = [
        c for c in df.columns
        if c not in numeric_cols and c not in date_cols and not pd.api.types.is_datetime64_any_dtype(df[c])
    ]
    for col in cat_cols:
        if df[col].isnull().any():
            mode_val = df[col].mode()
            if not mode_val.empty:
                df[col] = df[col].fillna(mode_val[0])
            else:
                df[col] = df[col].fillna('غير محدد')

    return _finalize_cleaned_output(
        df=df,
        filename=filename,
        initial_rows=initial_rows,
        initial_cols=initial_cols,
        duplicates_removed=duplicates_removed,
        missing_before=missing_before,
        missing_before_map=missing_before_map,
        dropped_cols=cols_to_drop,
        date_cols=date_cols,
    )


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
    initial_rows = len(df)
    initial_cols = len(df.columns)
    missing_before = int(df.isnull().sum().sum())
    missing_before_map = {col: int(df[col].isnull().sum()) for col in df.columns}

    # 1. Drop complete duplicates
    df = df.drop_duplicates()
    duplicates_removed = initial_rows - len(df)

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
    df, date_cols = _detect_and_parse_dates(df)

    # 6. Rename columns if requested
    if column_renames:
        valid_renames = {k: v for k, v in column_renames.items() if k in df.columns and v.strip()}
        if valid_renames:
            df = df.rename(columns=valid_renames)
            date_cols = [valid_renames.get(c, c) for c in date_cols]
            missing_before_map = {valid_renames.get(k, k): v for k, v in missing_before_map.items()}

    dropped_cols = [c for c in columns_to_drop if c not in df.columns]

    return _finalize_cleaned_output(
        df=df,
        filename=filename,
        initial_rows=initial_rows,
        initial_cols=initial_cols,
        duplicates_removed=duplicates_removed,
        missing_before=missing_before,
        missing_before_map=missing_before_map,
        dropped_cols=dropped_cols,
        date_cols=date_cols,
    )


def _format_bin_label(low: float, high: float) -> str:
    """Format clean compact numeric interval labels for histograms."""
    def fmt(v: float) -> str:
        if abs(v) >= 1_000_000:
            return f"{v / 1_000_000:.1f}M"
        if abs(v) >= 10_000:
            return f"{v / 1_000:.1f}K"
        if abs(v - round(v)) < 0.05:
            return f"{int(round(v)):,}"
        return f"{v:,.1f}"
    return f"{fmt(low)}–{fmt(high)}"


def _build_histogram(series: pd.Series, col_name: str, stats: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """Compute an accurate statistical frequency histogram using Sturges' rule."""
    s = pd.to_numeric(series, errors='coerce').dropna()
    if s.empty:
        return {"label": "", "title": "", "data": []}

    n = len(s)
    k = int(np.clip(np.ceil(np.log2(max(n, 2)) + 1), 5, 12))
    if s.nunique() <= 6:
        vc = s.value_counts().sort_index()
        data = [
            {
                "name": f"{_safe_number(idx):g}",
                "value": int(cnt),
                "pct": round(int(cnt) / n * 100, 1),
            }
            for idx, cnt in vc.items()
        ]
    else:
        counts, edges = np.histogram(s, bins=k)
        data = []
        for i in range(len(counts)):
            data.append({
                "name": _format_bin_label(float(edges[i]), float(edges[i + 1])),
                "value": int(counts[i]),
                "pct": round(int(counts[i]) / n * 100, 1),
                "binStart": _safe_number(edges[i]),
                "binEnd": _safe_number(edges[i + 1]),
            })

    col_stats = stats or {}
    mean_v = col_stats.get("mean", _safe_number(s.mean()))
    median_v = col_stats.get("median", _safe_number(s.median()))
    std_v = col_stats.get("std", _safe_number(s.std(ddof=1)) if n > 1 else 0.0)
    skew_v = col_stats.get("skewness", _safe_number(s.skew()) if n > 2 and std_v > 0 else 0.0)

    skew_desc = "متماثل تقريباً"
    if skew_v > 0.5:
        skew_desc = "التواء يميني (قيم مرتفعة شاذة)"
    elif skew_v < -0.5:
        skew_desc = "التواء يساري (تركّز في القيم العليا)"

    return {
        "chart_mode": "histogram",
        "label": f"{col_name} · التوزيع التكراري (n={n:,})",
        "title": f"التوزيع الإحصائي لـ {col_name}",
        "x_label": col_name,
        "y_label": "التكرار (عدد السجلات)",
        "mean_value": mean_v,
        "median_value": median_v,
        "std_value": std_v,
        "skewness": skew_v,
        "description": f"المتوسط = {mean_v:,} | الوسيط = {median_v:,} | الانحراف المعياري = {std_v:,} ({skew_desc})",
        "data": data,
    }


def generate_chart_data(
    df: pd.DataFrame,
    numeric_cols: List[str],
    cat_cols: List[str],
    date_cols: List[str],
    numeric_stats: Optional[Dict[str, Dict[str, Any]]] = None,
    correlations: Optional[Dict[str, Any]] = None,
    quality_metrics: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Automatically generates scientifically accurate chart-ready data from the cleaned DataFrame.
    Guarantees:
    - No silent truncation of time series
    - Pie chart percentages calculated against the true 100% dataset total (with 'أخرى' grouping)
    - Non-ID metric selection
    - Rich axis metadata, reference lines (mean/median), moving average, histogram, and scatter correlation
    """
    palette = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#94a3b8"]
    result: Dict[str, Any] = {
        "area_chart": {"label": "", "title": "", "data": []},
        "bar_chart": {"label": "", "title": "", "data": []},
        "pie_chart": {"label": "", "title": "", "data": [], "colors": palette},
        "histogram_chart": None,
        "scatter_chart": None,
        "radar_data": quality_metrics.get("axes") if quality_metrics else None,
    }

    # Prefer non-ID numeric columns for primary analytics
    metric_cols = [c for c in numeric_cols if not _is_id_like_column(df, c)]
    if not metric_cols:
        metric_cols = numeric_cols

    primary_num = metric_cols[0] if metric_cols else None
    secondary_num = metric_cols[1] if len(metric_cols) > 1 else None

    # Prefer categorical columns with meaningful cardinality (2..30 unique values)
    good_cat_cols = sorted(
        [c for c in cat_cols if 2 <= df[c].nunique() <= 30],
        key=lambda c: df[c].nunique()
    )
    if not good_cat_cols:
        good_cat_cols = cat_cols

    # ── 1. Area Chart: Complete Chronological Time Series (or Histogram fallback) ──
    if date_cols and primary_num:
        date_col = date_cols[0]
        value_col = primary_num
        ts = df[[date_col, value_col]].dropna().sort_values(date_col)
        if not ts.empty:
            span_days = int((ts[date_col].max() - ts[date_col].min()).days)
            agg_fn = "mean" if _is_rate_or_average_column(value_col) else "sum"
            agg_ar = "المتوسط" if agg_fn == "mean" else "الإجمالي"

            if span_days <= 45:
                ts['_period_key'] = ts[date_col].dt.strftime('%Y-%m-%d')
                granularity = "يومي"
            elif span_days <= 180:
                ts['_period_key'] = ts[date_col].dt.to_period('W').apply(lambda p: p.start_time.strftime('%Y-%m-%d'))
                granularity = "أسبوعي"
            elif span_days <= 1460:
                ts['_period_key'] = ts[date_col].dt.strftime('%Y-%m')
                granularity = "شهري"
            else:
                ts['_period_key'] = ts[date_col].dt.strftime('%Y')
                granularity = "سنوي"

            grouped = (
                ts.groupby('_period_key', sort=True)[value_col]
                .agg(['sum', 'mean', 'count'])
                .reset_index()
                .sort_values('_period_key')
            )

            # If still > 48 points (e.g. daily across 45 days or many years), downsample evenly by coarser period
            if len(grouped) > 48 and granularity == "يومي":
                ts['_period_key'] = ts[date_col].dt.to_period('W').apply(lambda p: p.start_time.strftime('%Y-%m-%d'))
                granularity = "أسبوعي"
                grouped = ts.groupby('_period_key', sort=True)[value_col].agg(['sum', 'mean', 'count']).reset_index().sort_values('_period_key')

            values_series = grouped[agg_fn]
            ma_series = values_series.rolling(window=3, min_periods=1).mean()
            mean_period = _safe_number(values_series.mean())

            trend_pct = 0.0
            if len(values_series) >= 2 and abs(float(values_series.iloc[0])) > 1e-9:
                trend_pct = round((float(values_series.iloc[-1]) - float(values_series.iloc[0])) / abs(float(values_series.iloc[0])) * 100, 1)

            data = []
            for idx, row in grouped.iterrows():
                data.append({
                    "name": str(row['_period_key']),
                    "value": _safe_number(row[agg_fn]),
                    "movingAvg": _safe_number(ma_series.loc[idx]),
                    "count": int(row['count']),
                })

            result["area_chart"] = {
                "chart_mode": "timeseries",
                "label": f"{value_col} · {agg_ar} {granularity} ({len(data)} فترة)",
                "title": f"الاتجاه الزمني لـ {value_col}",
                "x_label": date_col,
                "y_label": f"{agg_ar} {value_col}",
                "aggregation": agg_fn,
                "granularity": granularity,
                "mean_value": mean_period,
                "trend_pct": trend_pct,
                "total_records": int(len(ts)),
                "description": f"تجميع {granularity} ({agg_ar}) عبر {len(data)} فترة زمنية ({len(ts):,} سجل)، المتوسط الفتري = {mean_period:,}، التغير من البداية للنهاية: {trend_pct:+.1f}%.",
                "data": data,
            }
            # Also provide dedicated statistical histogram of primary_num
            result["histogram_chart"] = _build_histogram(df[primary_num], primary_num, (numeric_stats or {}).get(primary_num))
    elif primary_num:
        # Without a date column, a true statistical histogram is scientifically accurate (never raw head(20))
        hist = _build_histogram(df[primary_num], primary_num, (numeric_stats or {}).get(primary_num))
        result["area_chart"] = hist
        result["histogram_chart"] = hist

    # ── 2. Bar Chart: Top Categories Aggregated by Primary Metric (or True Counts) ──
    if good_cat_cols:
        bar_col = good_cat_cols[0]
        total_cats = int(df[bar_col].nunique())
        if primary_num:
            agg_fn = "mean" if _is_rate_or_average_column(primary_num) else "sum"
            agg_ar = "متوسط" if agg_fn == "mean" else "إجمالي"
            grouped = (
                df.groupby(bar_col, dropna=False)[primary_num]
                .agg(['sum', 'mean', 'count'])
                .sort_values(agg_fn, ascending=False)
            )
            top_n = grouped.head(8)
            rest = grouped.iloc[8:]
            data = [
                {
                    "name": str(k) if len(str(k)) <= 22 else str(k)[:20] + "…",
                    "fullName": str(k),
                    "value": _safe_number(row[agg_fn]),
                    "count": int(row['count']),
                }
                for k, row in top_n.iterrows()
            ]
            if not rest.empty and agg_fn == "sum":
                data.append({
                    "name": f"أخرى ({len(rest)})",
                    "fullName": f"أخرى ({len(rest)} فئة)",
                    "value": _safe_number(rest['sum'].sum()),
                    "count": int(rest['count'].sum()),
                })
            mean_bar = _safe_number(grouped[agg_fn].mean())
            result["bar_chart"] = {
                "label": f"{agg_ar} {primary_num} حسب {bar_col}",
                "title": f"مقارنة {primary_num} عبر {bar_col}",
                "x_label": bar_col,
                "y_label": f"{agg_ar} {primary_num}",
                "aggregation": agg_fn,
                "mean_value": mean_bar,
                "total_categories": total_cats,
                "description": f"مقارنة {agg_ar} '{primary_num}' عبر فئات '{bar_col}' ({total_cats} فئة فريدة)؛ المتوسط العام للفئة = {mean_bar:,}.",
                "data": data,
            }
        else:
            counts = df[bar_col].value_counts()
            top_n = counts.head(8)
            rest_sum = int(counts.iloc[8:].sum())
            total_cnt = int(counts.sum())
            data = [
                {
                    "name": str(k) if len(str(k)) <= 22 else str(k)[:20] + "…",
                    "fullName": str(k),
                    "value": int(v),
                    "pct": round(int(v) / max(total_cnt, 1) * 100, 1),
                }
                for k, v in top_n.items()
            ]
            if rest_sum > 0:
                data.append({
                    "name": f"أخرى ({len(counts) - 8})",
                    "fullName": f"أخرى ({len(counts) - 8} فئة)",
                    "value": rest_sum,
                    "pct": round(rest_sum / max(total_cnt, 1) * 100, 1),
                })
            result["bar_chart"] = {
                "label": f"تكرار {bar_col} ({total_cats} فئة)",
                "title": f"توزيع التكرارات لـ {bar_col}",
                "x_label": bar_col,
                "y_label": "عدد السجلات",
                "aggregation": "count",
                "mean_value": _safe_number(counts.mean()),
                "total_categories": total_cats,
                "description": f"عدد السجلات في كل فئة من '{bar_col}' (إجمالي {total_cnt:,} سجل).",
                "data": data,
            }
    elif secondary_num:
        result["bar_chart"] = _build_histogram(df[secondary_num], secondary_num, (numeric_stats or {}).get(secondary_num))

    # ── 3. Pie / Donut Chart: True 100% Proportions (Top 5 + 'أخرى') ──
    pie_col = good_cat_cols[1] if len(good_cat_cols) > 1 else (good_cat_cols[0] if good_cat_cols else None)
    if pie_col:
        use_metric_sum = (
            primary_num is not None
            and not _is_rate_or_average_column(primary_num)
            and (df[primary_num].dropna() >= 0).all()
            and float(df[primary_num].sum()) > 0
            and pie_col != (good_cat_cols[0] if good_cat_cols else None)
        )
        if use_metric_sum and primary_num:
            series = df.groupby(pie_col, dropna=False)[primary_num].sum().sort_values(ascending=False)
            metric_desc = f"الحصة من إجمالي {primary_num}"
        else:
            series = df[pie_col].fillna("غير محدد").value_counts()
            metric_desc = "نسبة السجلات"

        total_all = float(series.sum())
        if total_all > 0:
            top_5 = series.head(5)
            rest_sum = float(series.iloc[5:].sum())
            data = []
            for k, v in top_5.items():
                val = _safe_number(v) if use_metric_sum else int(v)
                pct_num = round(float(v) / total_all * 100.0, 1)
                data.append({
                    "name": str(k) if len(str(k)) <= 20 else str(k)[:18] + "…",
                    "fullName": str(k),
                    "value": val,
                    "pct": f"{pct_num}%",
                    "pct_num": pct_num,
                })
            if rest_sum > 0:
                rest_val = _safe_number(rest_sum) if use_metric_sum else int(rest_sum)
                rest_pct = round(rest_sum / total_all * 100.0, 1)
                data.append({
                    "name": f"أخرى ({len(series) - 5})",
                    "fullName": f"فئات أخرى ({len(series) - 5})",
                    "value": rest_val,
                    "pct": f"{rest_pct}%",
                    "pct_num": rest_pct,
                })

            result["pie_chart"] = {
                "label": f"{pie_col} · {metric_desc} (100%)",
                "title": f"التوزيع النسبي لـ {pie_col}",
                "total_value": _safe_number(total_all) if use_metric_sum else int(total_all),
                "total_categories": int(len(series)),
                "metric_label": primary_num if use_metric_sum else "عدد السجلات",
                "description": f"تمثيل دقيق بنسبة 100% من إجمالي البيانات ({int(len(series))} فئة، أعلاها '{data[0]['fullName']}' بنسبة {data[0]['pct']}).",
                "data": data,
                "colors": palette[:len(data)],
            }

    # ── 4. Scatter Correlation Chart (Strongest numeric pair) ──
    top_pairs = (correlations or {}).get("top_pairs", [])
    if top_pairs:
        best = top_pairs[0]
        col_x, col_y, r_val = best["col_a"], best["col_b"], best["r"]
        scatter_df = df[[col_x, col_y]].dropna()
        if len(scatter_df) >= 3:
            total_pts = len(scatter_df)
            if total_pts > 150:
                indices = np.linspace(0, total_pts - 1, 150, dtype=int)
                sampled = scatter_df.iloc[indices]
            else:
                sampled = scatter_df

            x_vals = scatter_df[col_x].astype(float)
            y_vals = scatter_df[col_y].astype(float)
            trendline = []
            if float(x_vals.std()) > 0:
                slope, intercept = np.polyfit(x_vals, y_vals, 1)
                x_min, x_max = float(x_vals.min()), float(x_vals.max())
                trendline = [
                    {"x": _safe_number(x_min), "y": _safe_number(slope * x_min + intercept)},
                    {"x": _safe_number(x_max), "y": _safe_number(slope * x_max + intercept)},
                ]

            result["scatter_chart"] = {
                "label": f"تحليل الارتباط · r = {r_val:+.3f} ({best['strength']} {best['direction']})",
                "title": f"العلاقة بين {col_x} و {col_y}",
                "x_label": col_x,
                "y_label": col_y,
                "r": r_val,
                "r_squared": round(r_val * r_val, 3),
                "strength": best["strength"],
                "direction": best["direction"],
                "total_points": total_pts,
                "trendline": trendline,
                "description": f"معامل ارتباط بيرسون r = {r_val:+.3f} (معامل التحديد R² = {round(r_val * r_val * 100, 1)}%) عبر {total_pts:,} نقطة.",
                "data": [
                    {"x": _safe_number(row[col_x]), "y": _safe_number(row[col_y])}
                    for _, row in sampled.iterrows()
                ],
            }

    return result


def _safe_number(val) -> float:
    """Convert numpy types to Python float, handle NaN/Inf."""
    if pd.isna(val) or np.isinf(val):
        return 0.0
    return round(float(val), 2)


def get_outliers_alerts(df: pd.DataFrame, numeric_cols: List[str]) -> List[Dict[str, Any]]:
    """Detect outliers using IQR method (with MAD fallback) and return structured diagnostics."""
    alerts: List[Dict[str, Any]] = []
    stats_map = _compute_numeric_stats(df, numeric_cols)

    for col, st in stats_map.items():
        if df[col].nunique() < 8:
            continue
        outliers_count = st["outlier_count"]
        if outliers_count <= 0:
            continue

        pct = st["outlier_pct"]
        severity = "high" if pct >= 5.0 else "medium"
        if pct >= 5.0:
            msg = f"تم اكتشاف {outliers_count} قيمة شاذة ({pct}%) في عمود '{col}' خارج النطاق [{st['lower_bound']:,} .. {st['upper_bound']:,}] — نسبة مرتفعة"
        else:
            msg = f"تم اكتشاف {outliers_count} قيمة شاذة محتملة ({pct}%) في عمود '{col}' خارج النطاق [{st['lower_bound']:,} .. {st['upper_bound']:,}]"

        alerts.append({
            "type": "outlier",
            "severity": severity,
            "column": col,
            "count": outliers_count,
            "pct": pct,
            "lower_bound": st["lower_bound"],
            "upper_bound": st["upper_bound"],
            "message": msg,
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
    Builds a scientifically accurate custom chart dataset based on user parameters.
    Preserves chronological/numeric ordering for continuous axes and computes accurate stats.
    """
    if not os.path.exists(file_path):
        raise ValueError("الملف غير موجود")

    df = load_dataframe(file_path, os.path.basename(file_path))
    df = parse_currency_and_percentages(df)
    df, date_cols = _detect_and_parse_dates(df)

    if x_column not in df.columns:
        raise ValueError(f"العمود {x_column} غير موجود في البيانات")

    if y_column and y_column not in df.columns:
        raise ValueError(f"العمود {y_column} غير موجود في البيانات")

    agg_labels = {
        "sum": "المجموع",
        "mean": "المتوسط",
        "median": "الوسيط",
        "count": "العدد",
        "min": "الحد الأدنى",
        "max": "الحد الأعلى",
        "none": "القيم الخام",
    }
    palette = ["#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#14b8a6", "#94a3b8"]

    # ── Histogram mode ──
    if chart_type == "histogram":
        target_col = y_column or x_column
        if not pd.api.types.is_numeric_dtype(df[target_col]):
            df[target_col] = pd.to_numeric(df[target_col], errors='coerce')
        hist = _build_histogram(df[target_col], target_col)
        return {
            "chart_type": "histogram",
            "label": hist["label"],
            "title": hist["title"],
            "x_label": target_col,
            "y_label": "التكرار (عدد السجلات)",
            "aggregation_label": "التوزيع التكراري",
            "sample_count": int(df[target_col].dropna().shape[0]),
            "stats": {
                "mean": hist.get("mean_value"),
                "median": hist.get("median_value"),
                "std": hist.get("std_value"),
                "skewness": hist.get("skewness"),
            },
            "data": hist["data"],
            "colors": palette,
        }

    # ── Scatter correlation mode ──
    if chart_type == "scatter":
        if not y_column:
            raise ValueError("يتطلب مخطط التشتت (Scatter) اختيار عمود للمحور Y")
        for c in (x_column, y_column):
            if not pd.api.types.is_numeric_dtype(df[c]):
                df[c] = pd.to_numeric(df[c], errors='coerce')
        scatter_df = df[[x_column, y_column]].dropna()
        if scatter_df.empty:
            raise ValueError("لا توجد قيم رقمية صالحة لرسم مخطط التشتت")

        n_pts = len(scatter_df)
        r_val = round(float(scatter_df[x_column].corr(scatter_df[y_column])), 3) if n_pts >= 2 else 0.0
        if np.isnan(r_val):
            r_val = 0.0

        trendline = []
        if n_pts >= 2 and float(scatter_df[x_column].std()) > 0:
            slope, intercept = np.polyfit(scatter_df[x_column].astype(float), scatter_df[y_column].astype(float), 1)
            xmin, xmax = float(scatter_df[x_column].min()), float(scatter_df[x_column].max())
            trendline = [
                {"x": _safe_number(xmin), "y": _safe_number(slope * xmin + intercept)},
                {"x": _safe_number(xmax), "y": _safe_number(slope * xmax + intercept)},
            ]

        sampled = scatter_df.iloc[np.linspace(0, n_pts - 1, 250, dtype=int)] if n_pts > 250 else scatter_df
        data = [{"x": _safe_number(row[x_column]), "y": _safe_number(row[y_column])} for _, row in sampled.iterrows()]
        return {
            "chart_type": "scatter",
            "label": f"{y_column} مقابل {x_column} · معامل الارتباط r = {r_val:+.3f}",
            "title": f"مخطط التشتت: {x_column} و {y_column}",
            "x_label": x_column,
            "y_label": y_column,
            "aggregation_label": "تشتت نقطي",
            "sample_count": n_pts,
            "trendline": trendline,
            "stats": {
                "pearson_r": r_val,
                "r_squared": round(r_val * r_val, 3),
                "mean_x": _safe_number(scatter_df[x_column].mean()),
                "mean_y": _safe_number(scatter_df[y_column].mean()),
            },
            "data": data,
            "colors": palette,
        }

    is_date_x = x_column in date_cols or pd.api.types.is_datetime64_any_dtype(df[x_column])
    is_numeric_x = pd.api.types.is_numeric_dtype(df[x_column])

    if aggregation == "none" or not y_column:
        if y_column:
            if not pd.api.types.is_numeric_dtype(df[y_column]):
                df[y_column] = pd.to_numeric(df[y_column], errors='coerce')
            plot_df = df[[x_column, y_column]].dropna()
            if is_date_x or is_numeric_x:
                plot_df = plot_df.sort_values(x_column)
            plot_df = plot_df.head(150)
            data = [
                {
                    "name": row[x_column].strftime('%Y-%m-%d') if is_date_x else str(row[x_column]),
                    "value": _safe_number(row[y_column]),
                }
                for _, row in plot_df.iterrows()
            ]
            y_label = y_column
        else:
            counts = df[x_column].dropna().value_counts()
            total_cnt = int(counts.sum())
            if chart_type == "pie":
                top_c = counts.head(7)
                rest_c = int(counts.iloc[7:].sum())
                data = [
                    {"name": str(k), "value": int(v), "pct": f"{round(int(v)/max(total_cnt,1)*100, 1)}%"}
                    for k, v in top_c.items()
                ]
                if rest_c > 0:
                    data.append({"name": f"أخرى ({len(counts)-7})", "value": rest_c, "pct": f"{round(rest_c/max(total_cnt,1)*100, 1)}%"})
            else:
                if is_date_x or is_numeric_x:
                    counts = counts.sort_index()
                counts = counts.head(30)
                data = [
                    {
                        "name": k.strftime('%Y-%m-%d') if is_date_x and hasattr(k, 'strftime') else str(k),
                        "value": int(v),
                        "pct": f"{round(int(v)/max(total_cnt,1)*100, 1)}%",
                    }
                    for k, v in counts.items()
                ]
            y_label = "عدد السجلات"
    else:
        if not pd.api.types.is_numeric_dtype(df[y_column]):
            df[y_column] = pd.to_numeric(df[y_column], errors='coerce')

        work_df = df[[x_column, y_column]].dropna()
        if is_date_x and len(work_df) > 36:
            work_df = work_df.copy()
            work_df['_period'] = work_df[x_column].dt.strftime('%Y-%m')
            grouped = work_df.groupby('_period')[y_column]
        else:
            grouped = work_df.groupby(x_column)[y_column]

        if aggregation == "sum":
            agg_res = grouped.sum()
        elif aggregation == "mean":
            agg_res = grouped.mean()
        elif aggregation == "median":
            agg_res = grouped.median()
        elif aggregation == "count":
            agg_res = grouped.count()
        elif aggregation == "min":
            agg_res = grouped.min()
        elif aggregation == "max":
            agg_res = grouped.max()
        else:
            agg_res = grouped.sum()

        # Preserve chronological/numeric order for dates & numbers; sort descending for categories
        if is_date_x or is_numeric_x:
            agg_res = agg_res.sort_index()
        else:
            agg_res = agg_res.sort_values(ascending=False)

        total_agg = float(agg_res.sum()) if len(agg_res) > 0 else 0.0

        if chart_type == "pie":
            agg_sorted = agg_res.sort_values(ascending=False)
            top_c = agg_sorted.head(7)
            rest_val = float(agg_sorted.iloc[7:].sum())
            denom = total_agg if total_agg > 0 else 1.0
            data = [
                {
                    "name": k.strftime('%Y-%m-%d') if hasattr(k, 'strftime') else str(k),
                    "value": _safe_number(v),
                    "pct": f"{round(float(v) / denom * 100, 1)}%" if total_agg > 0 else "0%",
                }
                for k, v in top_c.items()
            ]
            if rest_val > 0:
                data.append({
                    "name": f"أخرى ({len(agg_sorted) - 7})",
                    "value": _safe_number(rest_val),
                    "pct": f"{round(rest_val / denom * 100, 1)}%",
                })
        else:
            agg_res = agg_res.head(50)
            data = [
                {
                    "name": k.strftime('%Y-%m-%d') if hasattr(k, 'strftime') else str(k),
                    "value": _safe_number(v),
                }
                for k, v in agg_res.items()
            ]
        y_label = f"{agg_labels.get(aggregation, aggregation)} ({y_column})"

    vals = [d["value"] for d in data if isinstance(d.get("value"), (int, float))]
    chart_stats = {}
    if vals:
        arr = np.array(vals, dtype=float)
        chart_stats = {
            "mean": _safe_number(arr.mean()),
            "median": _safe_number(np.median(arr)),
            "min": _safe_number(arr.min()),
            "max": _safe_number(arr.max()),
            "total": _safe_number(arr.sum()),
        }

    return {
        "chart_type": chart_type,
        "label": f"{y_label} حسب {x_column}",
        "title": f"{y_label} — {x_column}",
        "x_label": x_column,
        "y_label": y_label,
        "aggregation_label": agg_labels.get(aggregation, aggregation) if y_column else "التكرار",
        "sample_count": len(df),
        "stats": chart_stats,
        "data": data,
        "colors": palette,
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

