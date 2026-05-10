// script.js

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const uploadInput = document.getElementById('csv-upload');
    const uploadStatus = document.getElementById('upload-status');
    const aiText = document.getElementById('ai-text');
    const statsContainer = document.getElementById('stats-container');
    const tableHead = document.getElementById('table-head');
    const tableBody = document.getElementById('table-body');
    const recordCount = document.getElementById('record-count');
    const searchInput = document.getElementById('search-input');
    const xAxisSelect = document.getElementById('x-axis-select');
    const yAxisSelect = document.getElementById('y-axis-select');
    const chartTypeSelect = document.getElementById('chart-type');
    const generateChartBtn = document.getElementById('generate-chart-btn');
    const exportBtn = document.getElementById('export-btn');
    const themeToggle = document.getElementById('theme-toggle');
    
    let currentChart = null;
    let currentColumns = [];

    // Theme Toggle
    themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('light-mode');
        themeToggle.innerText = document.body.classList.contains('light-mode') ? 'TOGGLE DARK MODE' : 'TOGGLE LIGHT MODE';
        if (currentChart) updateChartTheme();
    });

    // File Upload Handler
    uploadInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        uploadStatus.innerText = `Loading ${file.name}...`;
        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await fetch('/upload', {
                method: 'POST',
                body: formData
            });
            const result = await response.json();

            if (response.ok) {
                uploadStatus.innerText = `${file.name} loaded (${result.rows} rows)`;
                uploadStatus.style.color = 'var(--neon-cyan)';
                aiText.innerText = result.insights;
                currentColumns = result.columns;
                
                populateSelects(currentColumns);
                fetchSummaryStats();
                fetchData();
            } else {
                throw new Error(result.error);
            }
        } catch (error) {
            uploadStatus.innerText = `Error: ${error.message}`;
            uploadStatus.style.color = '#ff4444';
        }
    });

    // Fetch and Render Table Data
    async function fetchData(search = '') {
        try {
            const response = await fetch(`/data?search=${encodeURIComponent(search)}`);
            const result = await response.json();
            
            if (response.ok) {
                renderTable(result.data, currentColumns);
                recordCount.innerText = `${result.total_records} records`;
            }
        } catch (error) {
            console.error("Error fetching data:", error);
        }
    }

    // Fetch and Render Summary Stats
    async function fetchSummaryStats() {
        try {
            const response = await fetch('/summary');
            const result = await response.json();
            
            if (response.ok && result.stats) {
                statsContainer.innerHTML = '';
                // Take top 4 numeric columns for stats
                const topStats = result.stats.slice(0, 4);
                
                if (topStats.length === 0) {
                    statsContainer.innerHTML = `<div class="stat-card glass-panel"><div class="stat-title">NOTICE</div><div class="stat-value" style="font-size:1rem;">No numeric columns found</div></div>`;
                    return;
                }

                topStats.forEach(stat => {
                    const card = document.createElement('div');
                    card.className = 'stat-card glass-panel';
                    card.innerHTML = `
                        <div class="stat-title">AVG ${stat.column.toUpperCase()}</div>
                        <div class="stat-value">${stat.mean}</div>
                    `;
                    statsContainer.appendChild(card);
                });
            }
        } catch (error) {
            console.error("Error fetching stats:", error);
        }
    }

    function renderTable(data, columns) {
        if (!data || data.length === 0) {
            tableHead.innerHTML = '<th>No data found</th>';
            tableBody.innerHTML = '';
            return;
        }

        // Render Headers
        tableHead.innerHTML = '';
        columns.forEach(col => {
            const th = document.createElement('th');
            th.innerText = col;
            tableHead.appendChild(th);
        });

        // Render Rows
        tableBody.innerHTML = '';
        data.forEach(row => {
            const tr = document.createElement('tr');
            columns.forEach(col => {
                const td = document.createElement('td');
                td.innerText = row[col] !== null ? row[col] : '';
                tr.appendChild(td);
            });
            tableBody.appendChild(tr);
        });
    }

    function populateSelects(columns) {
        xAxisSelect.innerHTML = '<option value="">X Axis</option>';
        yAxisSelect.innerHTML = '<option value="">Y Axis</option>';
        
        columns.forEach(col => {
            xAxisSelect.innerHTML += `<option value="${col}">${col}</option>`;
            yAxisSelect.innerHTML += `<option value="${col}">${col}</option>`;
        });
        
        // Auto-select first two columns if available
        if (columns.length > 0) xAxisSelect.value = columns[0];
        if (columns.length > 1) yAxisSelect.value = columns[1];
    }

    // Search Functionality
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            fetchData(e.target.value);
        }, 500);
    });

    // Chart Generation
    generateChartBtn.addEventListener('click', async () => {
        const xAxis = xAxisSelect.value;
        const yAxis = yAxisSelect.value;
        const chartType = chartTypeSelect.value;

        if (!xAxis || !yAxis) {
            alert('Please select both X and Y axes');
            return;
        }

        try {
            const response = await fetch('/chart_data', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ x_axis: xAxis, y_axis: yAxis, chart_type: chartType })
            });
            const result = await response.json();

            if (response.ok) {
                renderChart(result);
            } else {
                alert(result.error);
            }
        } catch (error) {
            console.error("Error generating chart:", error);
        }
    });

    function renderChart(data) {
        const ctx = document.getElementById('mainChart').getContext('2d');
        
        if (currentChart) {
            currentChart.destroy();
        }

        const isLightMode = document.body.classList.contains('light-mode');
        const gridColor = isLightMode ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)';
        const textColor = isLightMode ? '#333' : '#e0e0ff';
        const primaryColor = '#b500ff';
        const secondaryColor = '#00f3ff';

        currentChart = new Chart(ctx, {
            type: data.chart_type,
            data: {
                labels: data.labels,
                datasets: [{
                    label: `${data.y_label} vs ${data.x_label}`,
                    data: data.values,
                    backgroundColor: data.chart_type === 'pie' ? [primaryColor, secondaryColor, '#ff0055', '#00ffaa'] : primaryColor,
                    borderColor: secondaryColor,
                    borderWidth: 1,
                    pointBackgroundColor: primaryColor,
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: textColor } }
                },
                scales: data.chart_type !== 'pie' ? {
                    x: { grid: { color: gridColor }, ticks: { color: textColor } },
                    y: { grid: { color: gridColor }, ticks: { color: textColor } }
                } : {}
            }
        });
    }

    function updateChartTheme() {
        if (!currentChart) return;
        const isLightMode = document.body.classList.contains('light-mode');
        const gridColor = isLightMode ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.1)';
        const textColor = isLightMode ? '#333' : '#e0e0ff';

        if(currentChart.options.scales.x) {
            currentChart.options.scales.x.grid.color = gridColor;
            currentChart.options.scales.x.ticks.color = textColor;
            currentChart.options.scales.y.grid.color = gridColor;
            currentChart.options.scales.y.ticks.color = textColor;
        }
        currentChart.options.plugins.legend.labels.color = textColor;
        currentChart.update();
    }
});
