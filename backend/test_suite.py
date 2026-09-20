import os
import pandas as pd
import numpy as np
from data_cleaner import load_dataframe, clean_and_summarize, execute_dataset_query, parse_currency_and_percentages, clean_arabic_text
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

def test_api_endpoints():
    print("Testing FastAPI endpoints...")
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

if __name__ == "__main__":
    test_data_cleaner()
    test_api_endpoints()
    print("\n>>> ALL TESTS PASSED SUCCESSFULLY! <<<")
