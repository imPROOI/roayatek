import os
import pandas as pd
import numpy as np
from data_cleaner import (
    load_dataframe,
    clean_and_summarize,
    execute_dataset_query,
    parse_currency_and_percentages,
    clean_arabic_text,
    get_outliers_alerts,
    build_custom_chart,
)
from fastapi.testclient import TestClient
from main import app

def test_data_cleaner():
    print("Testing Arabic normalization and data cleaner...")
    # Test Arabic text normalization
    sample_text = "أهلاً بِكُمْ ١٢٣٤٥"
    normalized = clean_arabic_text(sample_text)
    assert "12345" in normalized, f"Failed Hindi numeral conversion: {normalized}"
    assert "اهلا" in normalized, f"Failed Alef normalization: {normalized}"
    print("[OK] Arabic text normalization passed.")

    # Create dummy Arabic CSV
    dummy_csv = "dummy_arabic_test.csv"
    with open(dummy_csv, "w", encoding="utf-8-sig") as f:
        f.write("الاسم,المدينة,المبيعات,النسبة\n")
        f.write('أحمد,الرياض,"1,500 SAR",15%\n')
        f.write('سارة,جدة,"2,200 ر.س",25%\n')
        f.write('محمد,الدمام,"800 USD",10%\n')

    try:
        df = load_dataframe(dummy_csv, dummy_csv)
        assert len(df) == 3
        print("[OK] load_dataframe read utf-8-sig successfully.")

        # Test currency and percentage parsing
        df_parsed = parse_currency_and_percentages(df)
        assert pd.api.types.is_numeric_dtype(df_parsed['المبيعات']), "Currency column was not converted to numeric"
        assert pd.api.types.is_numeric_dtype(df_parsed['النسبة']), "Percentage column was not converted to numeric"
        print("[OK] Currency and percentage parser passed.")

        # Test DuckDB execution
        query_res = execute_dataset_query(dummy_csv, "SELECT الاسم, المدينة FROM data WHERE المدينة = 'الرياض'")
        assert query_res['row_count'] == 1
        assert query_res['rows'][0]['الاسم'] == 'أحمد'
        print("[OK] DuckDB in-memory query execution passed.")

    finally:
        if os.path.exists(dummy_csv):
            os.remove(dummy_csv)

def test_duckdb_security_and_limits():
    print("Testing DuckDB security and row limit capping...")
    dummy_csv = "dummy_security_test.csv"
    with open(dummy_csv, "w", encoding="utf-8") as f:
        f.write("id,val\n")
        for i in range(600):
            f.write(f"{i},{i*10}\n")
    
    try:
        # 1. Verify external access is blocked (e.g. read_csv or file access via DuckDB)
        try:
            execute_dataset_query(dummy_csv, f"SELECT * FROM read_csv('{dummy_csv}')")
            assert False, "Expected security error for external access, but query succeeded!"
        except Exception as e:
            err_msg = str(e).lower()
            assert any(k in err_msg for k in ["permission", "disabled", "not allow", "external access"]), f"Unexpected error message: {e}"
            print(f"[OK] DuckDB blocked external access with error: {e}")

        # 2. Verify hard cap of 500 rows is enforced even with large LIMIT
        res = execute_dataset_query(dummy_csv, "SELECT * FROM data LIMIT 1000")
        assert res["row_count"] == 500, f"Expected 500 rows hard cap, got: {res['row_count']}"
        assert len(res["rows"]) == 500
        print("[OK] DuckDB enforced 500 row limit cap.")
    finally:
        if os.path.exists(dummy_csv):
            os.remove(dummy_csv)

def test_outlier_alerts_and_chart_coercion():
    print("Testing outlier alert thresholds and chart numeric coercion...")
    # Create test dataframe with outliers (needs nunique >= 10)
    data = list(range(10, 60)) + [1000, 2000, 3000, 4000, 5000] # 5 outliers in 55 rows (> 5%)
    df = pd.DataFrame({"col": data})
    alerts = get_outliers_alerts(df, ["col"])
    assert len(alerts) == 1
    assert "نسبة مرتفعة" in alerts[0]["message"]
    print("[OK] Outlier alerts high percentage warning verified.")

    # Test build_custom_chart numeric coercion on string numeric column
    dummy_csv = "dummy_chart_test.csv"
    df_chart = pd.DataFrame({
        "category": ["A", "B", "A", "B"],
        "sales": ["100", "200", "300", "400"] # strings
    })
    df_chart.to_csv(dummy_csv, index=False)
    try:
        chart_res = build_custom_chart(dummy_csv, "category", "sales", "bar", "sum")
        assert chart_res["chart_type"] == "bar"
        assert len(chart_res["data"]) == 2
        values = {d["name"]: d["value"] for d in chart_res["data"]}
        assert values["A"] == 400.0
        assert values["B"] == 600.0
        print("[OK] Chart sum aggregation coerced string numbers successfully.")
    finally:
        if os.path.exists(dummy_csv):
            os.remove(dummy_csv)

def test_ai_service_imports_and_functions():
    print("Testing ai_service imports, typing, and functions...")
    import ai_service
    from ai_service import chat_with_data, generate_insights_from_schema

    # Verify Optional and List imported in module
    assert hasattr(ai_service, "Optional"), "Optional not found in ai_service"
    assert hasattr(ai_service, "List"), "List not found in ai_service"

    # Test generate_insights_from_schema fallback when api_key is empty
    summary = {
        "row_count": 10,
        "column_count": 2,
        "columns": ["الاسم", "العمر"],
        "numeric_stats": {}
    }
    insights = generate_insights_from_schema(summary, api_key="")
    assert "kpis" in insights
    assert len(insights["kpis"]) == 3

    # Test chat_with_data without API key returns warning string
    chat_out = chat_with_data(summary, [{"role": "user", "content": "مرحبا"}], api_key="")
    assert "مفتاح API" in chat_out

    # Test chat_with_data untrusted_dataset_sample tags and column slicing
    dummy_csv = "dummy_ai_test.csv"
    # Create DataFrame with 35 columns
    cols = {f"c{i}": [i] for i in range(35)}
    pd.DataFrame(cols).to_csv(dummy_csv, index=False)
    try:
        # Calling with dummy key will attempt client initialization or fallback
        res = chat_with_data(summary, [{"role": "user", "content": "مرحبا"}], api_key="dummy_key", file_path=dummy_csv)
        assert isinstance(res, str)
        print("[OK] chat_with_data handles datasets and security tags without crash.")
    finally:
        if os.path.exists(dummy_csv):
            os.remove(dummy_csv)

    print("[OK] ai_service typing and fallback checks passed.")

def test_guest_token_and_idor_protection():
    print("Testing guest token generation and IDOR protection...")
    client = TestClient(app)
    
    # 1. Upload via /analyze as guest (no user auth)
    dummy_content = b"name,amount\nAlice,100\nBob,200\n"
    res = client.post(
        "/analyze",
        files={"file": ("test_guest.csv", dummy_content, "text/csv")}
    )
    assert res.status_code == 200, f"/analyze failed: {res.text}"
    data = res.json()
    assert "file_id" in data
    assert "file_token" in data
    file_id = data["file_id"]
    guest_token = data["file_token"]
    assert guest_token and len(guest_token) > 10, f"Invalid guest_token: {guest_token}"
    print(f"[OK] Guest token generated via /analyze: {guest_token[:8]}...")
    
    # 2. Test IDOR on /query-data
    query_body = {"file_id": file_id, "sql_query": "SELECT * FROM data"}
    
    # 2a. Without token -> 403 Forbidden
    res_no_token = client.post("/query-data", json=query_body)
    assert res_no_token.status_code == 403, f"Expected 403 without token, got: {res_no_token.status_code}"
    
    # 2b. With invalid token -> 403 Forbidden
    res_wrong_token = client.post(
        "/query-data", 
        json=query_body, 
        headers={"X-File-Token": "invalid_wrong_token_xyz"}
    )
    assert res_wrong_token.status_code == 403, f"Expected 403 with wrong token, got: {res_wrong_token.status_code}"
    
    # 2c. With valid token in header -> 200 OK
    res_valid_token = client.post(
        "/query-data", 
        json=query_body, 
        headers={"X-File-Token": guest_token}
    )
    assert res_valid_token.status_code == 200, f"Expected 200 with valid token, got: {res_valid_token.status_code}"
    assert res_valid_token.json()["row_count"] == 2
    
    # 2d. With valid token inside JSON payload -> 200 OK
    query_body_with_token = {"file_id": file_id, "sql_query": "SELECT * FROM data", "file_token": guest_token}
    res_body_token = client.post("/query-data", json=query_body_with_token)
    assert res_body_token.status_code == 200, f"Expected 200 with token in body, got: {res_body_token.status_code}"

    # 3. Test IDOR on /projects/{file_id}/sessions
    res_sess_no_token = client.get(f"/projects/{file_id}/sessions")
    assert res_sess_no_token.status_code == 403
    
    res_sess_valid_token = client.get(
        f"/projects/{file_id}/sessions",
        headers={"X-File-Token": guest_token}
    )
    assert res_sess_valid_token.status_code == 200

    # 4. Upload via /upload as guest
    res_up = client.post(
        "/upload",
        files={"file": ("test_guest_up.csv", dummy_content, "text/csv")},
        headers={"X-API-Key": "test_key", "X-AI-Provider": "gemini"}
    )
    assert res_up.status_code == 200, f"/upload failed: {res_up.text}"
    up_data = res_up.json()
    assert "file_token" in up_data
    assert "file_id" in up_data
    up_file_id = up_data["file_id"]
    up_token = up_data["file_token"]
    assert up_token and len(up_token) > 10
    print(f"[OK] Guest token generated via /upload: {up_token[:8]}...")

    # 4a. Download without token -> 403
    res_dl_no_tok = client.get(f"/download/{up_file_id}")
    assert res_dl_no_tok.status_code == 403

    # 4b. Download with wrong token -> 403
    res_dl_wrong_tok = client.get(f"/download/{up_file_id}", headers={"X-File-Token": "bad_token"})
    assert res_dl_wrong_tok.status_code == 403

    # 4c. Download with valid token in header -> 200
    res_dl_valid_hdr = client.get(f"/download/{up_file_id}", headers={"X-File-Token": up_token})
    assert res_dl_valid_hdr.status_code == 200

    # 4d. Download with valid token in query param (?token=...) -> 200
    res_dl_valid_query = client.get(f"/download/{up_file_id}?token={up_token}")
    assert res_dl_valid_query.status_code == 200

    # 5. Clean without token -> 403
    clean_body = {"file_id": file_id, "strategies": {}}
    assert client.post("/clean", json=clean_body).status_code == 403

    # Clean with token -> 200
    clean_body_valid = {"file_id": file_id, "strategies": {}, "file_token": guest_token}
    res_clean = client.post("/clean", json=clean_body_valid)
    assert res_clean.status_code == 200

    print("[OK] Guest token generation and IDOR protection across all endpoints fully verified.")

def test_api_endpoints():
    print("Testing FastAPI basic endpoints...")
    client = TestClient(app)
    
    # 1. Test health check
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"
    print("[OK] GET /health returned 200 healthy.")

    # 2. Test root
    res = client.get("/")
    assert res.status_code == 200
    print("[OK] GET / returned 200.")

def test_scientific_stats_and_chart_accuracy():
    print("Testing scientific descriptive stats, correlations, pie 100% accuracy, and time-series completeness...")
    dummy_csv = "dummy_scientific_test.csv"
    rows = ["date,category,sales,profit"]
    # 18 distinct months (previously truncated to 12!), 8 categories (pie must group top 5 + أخرى = 100%)
    categories = ["CatA", "CatB", "CatC", "CatD", "CatE", "CatF", "CatG", "CatH"]
    for i in range(24):
        month = f"2025-{(i % 12) + 1:02d}-15" if i < 12 else f"2026-{(i % 12) + 1:02d}-15"
        cat = categories[i % len(categories)]
        sales = (i + 1) * 100
        profit = (i + 1) * 25
        rows.append(f"{month},{cat},{sales},{profit}")
    # Add 1 duplicate row to verify audit trail
    rows.append(rows[1])

    with open(dummy_csv, "w", encoding="utf-8") as f:
        f.write("\n".join(rows))

    try:
        df, summary, chart_data = clean_and_summarize(dummy_csv, dummy_csv)
        assert summary["initial_row_count"] == 25
        assert summary["duplicate_rows_removed"] == 1
        assert summary["row_count"] == 24

        # Check rich numeric_stats
        sales_st = summary["numeric_stats"]["sales"]
        for key in ["count", "sum", "mean", "median", "std", "q1", "q3", "iqr", "skewness", "cv_pct"]:
            assert key in sales_st, f"Missing {key} in numeric_stats"
        assert sales_st["mean"] == 1250.0
        assert sales_st["median"] == 1250.0

        # Check Pearson correlation (sales and profit are perfectly linearly correlated)
        top_pair = summary["correlations"]["top_pairs"][0]
        assert top_pair["r"] == 1.0, f"Expected r=1.0, got {top_pair['r']}"

        # Check time series completeness: 24 distinct months should NOT be truncated to 12
        area_points = chart_data["area_chart"]["data"]
        assert len(area_points) == 24, f"Expected 24 monthly points, got {len(area_points)}"
        assert "movingAvg" in area_points[0]

        # Check pie chart 100% accuracy (top 5 + أخرى = 100%)
        pie_points = chart_data["pie_chart"]["data"]
        assert len(pie_points) == 6, f"Expected 5 top categories + 1 أخرى, got {len(pie_points)}"
        total_pie_pct = sum(p["pct_num"] for p in pie_points)
        assert abs(total_pie_pct - 100.0) <= 0.5, f"Pie percentages must sum to ~100%, got {total_pie_pct}"

        # Check histogram & scatter exist
        assert chart_data["histogram_chart"] is not None and len(chart_data["histogram_chart"]["data"]) >= 5
        assert chart_data["scatter_chart"] is not None and chart_data["scatter_chart"]["r"] == 1.0

        # Check custom chart preserves chronological order on date axis & supports scatter/histogram
        custom_ts = build_custom_chart(dummy_csv, "date", "sales", "line", "sum")
        dates = [d["name"] for d in custom_ts["data"]]
        assert dates == sorted(dates), f"Date axis was not sorted chronologically: {dates[:5]}"

        custom_scatter = build_custom_chart(dummy_csv, "sales", "profit", "scatter", "none")
        assert custom_scatter["stats"]["pearson_r"] == 1.0

        custom_hist = build_custom_chart(dummy_csv, "sales", None, "histogram", "none")
        assert len(custom_hist["data"]) >= 5

        print("[OK] Scientific stats, correlations, pie 100%, time-series, and custom chart tests passed.")
    finally:
        if os.path.exists(dummy_csv):
            os.remove(dummy_csv)


if __name__ == "__main__":
    test_data_cleaner()
    test_duckdb_security_and_limits()
    test_outlier_alerts_and_chart_coercion()
    test_scientific_stats_and_chart_accuracy()
    test_ai_service_imports_and_functions()
    test_guest_token_and_idor_protection()
    test_api_endpoints()
    print("\n>>> ALL TESTS PASSED SUCCESSFULLY! <<<")
