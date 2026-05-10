from flask import Flask, render_template, request, jsonify
import pandas as pd
import io

app = Flask(__name__, template_folder='.', static_folder='.', static_url_path='')

# In-memory storage for uploaded dataframe (demo only)
current_df = None

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/upload', methods=['POST'])
def upload_file():
    global current_df
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400
    
    file = request.files['file']
    if not file or file.filename.strip() == '':
        return jsonify({"error": "No selected file"}), 400
        
    if file.filename.endswith('.csv'):
        try:
            # Read CSV using pandas
            stream = io.StringIO(file.stream.read().decode("utf-8"))
            current_df = pd.read_csv(stream)
            
            if current_df.empty:
                return jsonify({"error": "Uploaded CSV is empty"}), 400
            
            # Get columns
            columns = current_df.columns.tolist()
            
            # Get a simple summary to pass as AI insights
            row_count = len(current_df)
            col_count = len(columns)
            insights = f"Successfully loaded {row_count} records across {col_count} columns."
            
            return jsonify({
                "message": "File uploaded successfully", 
                "columns": columns,
                "rows": row_count,
                "insights": insights
            })
        except Exception as e:
            return jsonify({"error": f"Failed to process CSV: {str(e)}"}), 500
    return jsonify({"error": "Invalid file type. Please upload a CSV."}), 400

@app.route('/data', methods=['GET'])
def get_data():
    if current_df is None:
        return jsonify({"error": "No data available"}), 400
        
    search_query = request.args.get('search', '').lower().strip()
    df_filtered = current_df
    
    if search_query:
        # Filter by search string across all string columns
        mask = df_filtered.astype(str).apply(lambda x: x.str.lower().str.contains(search_query)).any(axis=1)
        df_filtered = df_filtered[mask]
        
    # Limit rows for frontend performance
    df_preview = df_filtered.head(150)
    
    return jsonify({
        "data": df_preview.fillna("").to_dict(orient='records'),
        "total_records": len(df_filtered)
    })

@app.route('/chart_data', methods=['POST'])
def chart_data():
    if current_df is None:
        return jsonify({"error": "No data available"}), 400
        
    req_data = request.json or {}
    x_axis = req_data.get('x_axis')
    y_axis = req_data.get('y_axis')
    chart_type = req_data.get('chart_type', 'bar')
    
    if not x_axis or not y_axis:
        return jsonify({"error": "Missing axis selection"}), 400
        
    try:
        df_chart = current_df[[x_axis, y_axis]].dropna()
        if df_chart.empty:
            return jsonify({"error": "No valid data for selected columns"}), 400
            
        # Group by x and mean of y
        df_grouped = df_chart.groupby(x_axis)[y_axis].mean().reset_index()
        df_grouped = df_grouped.head(50) # Limit points
        
        labels = df_grouped[x_axis].astype(str).tolist()
        values = df_grouped[y_axis].tolist()
        
        return jsonify({
            "labels": labels,
            "values": values,
            "x_label": x_axis,
            "y_label": y_axis,
            "chart_type": chart_type
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/summary', methods=['GET'])
def get_summary():
    if current_df is None:
        return jsonify({"error": "No data available"}), 400
        
    numeric_df = current_df.select_dtypes(include=['number'])
    if numeric_df.empty:
        return jsonify({"stats": []})
        
    stats = [
        {
            "column": col,
            "min": round(float(numeric_df[col].min()), 2),
            "max": round(float(numeric_df[col].max()), 2),
            "mean": round(float(numeric_df[col].mean()), 2)
        }
        for col in numeric_df.columns
    ]
        
    return jsonify({"stats": stats})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
