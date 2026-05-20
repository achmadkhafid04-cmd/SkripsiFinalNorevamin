/* ============================================================
   EXECUTION.JS — Page 8 Live Execution (Interactive Plotly)
   ============================================================ */

(function () {
    'use strict';

    let isExecuted1 = false;
    let isExecuted2 = false;
    let isExecuted3 = false;

    function init() {
        // Section 0: Training Rewards
        const btnRun3 = document.getElementById('btn-run-3');
        if (btnRun3) {
            btnRun3.addEventListener('click', runSimulation3);
        }

        // Section 1: System Response
        const btnRun1 = document.getElementById('btn-run');
        if (btnRun1) {
            btnRun1.addEventListener('click', runSimulation1);
        }

        // Section 2: Control Signal
        const btnRun2 = document.getElementById('btn-run-2');
        if (btnRun2) {
            btnRun2.addEventListener('click', runSimulation2);
        }
    }

    // --- Execution 3: Training Rewards (reward.py) ---
    async function runSimulation3() {
        if (isExecuted3) return;

        const btnRow = document.getElementById('btn-run-3');
        const statusBox = document.getElementById('execution-status-3');
        const statusText = statusBox.querySelector('.status-text');
        const outputBox = document.getElementById('execution-output-3');

        btnRow.style.opacity = '0.5';
        btnRow.style.cursor = 'not-allowed';

        statusBox.style.display = 'flex';
        statusText.style.color = '#cdd6f4';
        statusText.textContent = 'python reward.py...';

        outputBox.innerHTML = '';

        try {
            const csvData = await fetch('training_rewards_history.csv').then(r => r.text());

            statusText.style.color = 'var(--accent-green)';
            statusText.textContent = 'Rendering interactive figure...';

            setTimeout(() => {
                statusBox.style.display = 'none';
                btnRow.innerHTML = '<span style="color:#11111b; font-weight:900;">✓ DONE (Training Rewards)</span>';
                btnRow.style.background = 'var(--accent-green)';

                outputBox.innerHTML = '<div id="plotly-canvas-3" style="width:100%; height:100%; border-radius:8px; overflow:hidden; animation: fadein 0.5s ease-in-out;"></div>';

                drawPlot3(csvData);

                isExecuted3 = true;
            }, 800);

        } catch (err) {
            statusText.style.color = 'var(--accent-red)';
            statusText.textContent = 'Error: ' + err.message;
        }
    }

    function drawPlot3(csvText) {
        const lines = csvText.trim().split('\n');
        const dataBySeed = {};
        const allEpisodes = new Set();

        for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].split(',');
            if (cols.length < 3) continue;
            
            const seed = cols[0];
            const episode = parseInt(cols[1]);
            const reward = parseFloat(cols[2]);
            
            if (!dataBySeed[seed]) {
                dataBySeed[seed] = { x: [], y: [] };
            }
            dataBySeed[seed].x.push(episode);
            dataBySeed[seed].y.push(reward);
            allEpisodes.add(episode);
        }

        const traces = [];
        const seeds = Object.keys(dataBySeed);
        
        // Use a color scale for seeds
        const colors = ['rgba(137,180,250,0.4)', 'rgba(166,227,161,0.4)', 'rgba(249,226,175,0.4)', 'rgba(243,139,168,0.4)', 'rgba(203,166,247,0.4)'];

        seeds.forEach((seed, idx) => {
            traces.push({
                x: dataBySeed[seed].x,
                y: dataBySeed[seed].y,
                name: `Seed ${seed}`,
                type: 'scatter',
                mode: 'lines',
                line: { width: 1.2, color: colors[idx % colors.length] },
                showlegend: seeds.length <= 12
            });
        });

        // Calculate Average
        const episodes = Array.from(allEpisodes).sort((a, b) => a - b);
        const avgY = episodes.map(ep => {
            let sum = 0, count = 0;
            seeds.forEach(seed => {
                const idx = dataBySeed[seed].x.indexOf(ep);
                if (idx !== -1) {
                    sum += dataBySeed[seed].y[idx];
                    count++;
                }
            });
            return count > 0 ? sum / count : null;
        });

        traces.push({
            x: episodes,
            y: avgY,
            name: 'Mean Reward (All Seeds)',
            type: 'scatter',
            mode: 'lines',
            line: { width: 3.5, color: '#ffffff' },
            zorder: 10
        });

        const layout = {
            paper_bgcolor: '#11111b', plot_bgcolor: '#11111b',
            font: { family: 'Inter, sans-serif', color: '#cdd6f4' },
            xaxis: { title: 'Episode', gridcolor: 'rgba(255,255,255,0.15)', zerolinecolor: 'rgba(255,255,255,0.2)' },
            yaxis: { title: 'Reward', gridcolor: 'rgba(255,255,255,0.15)', zerolinecolor: 'rgba(255,255,255,0.2)' },
            legend: { 
                bgcolor: 'rgba(0,0,0,0.5)', 
                font: { size: 9 }, 
                orientation: 'h', 
                y: 1.25,
                x: 0.5,
                xanchor: 'center'
            },
            margin: { l: 100, r: 100, t: 100, b: 60 }, hovermode: 'x unified'
        };

        Plotly.newPlot('plotly-canvas-3', traces, layout, { displayModeBar: true, responsive: true, displaylogo: false });
    }

    // --- Execution 1: System Response (SImulasicsv.py) ---
    async function runSimulation1() {
        if (isExecuted1) return;

        const btnRow = document.getElementById('btn-run');
        const statusBox = document.getElementById('execution-status');
        const statusText = statusBox.querySelector('.status-text');
        const outputBox = document.getElementById('execution-output');

        btnRow.style.opacity = '0.5';
        btnRow.style.cursor = 'not-allowed';

        statusBox.style.display = 'flex';
        statusText.style.color = '#cdd6f4';
        statusText.textContent = 'python SImulasicsv.py...';

        outputBox.innerHTML = '';

        try {
            const csvData = await fetch('ppo_pid_best_model_seed123.csv').then(r => r.text());

            statusText.style.color = 'var(--accent-green)';
            statusText.textContent = 'Rendering interactive figure...';

            setTimeout(() => {
                statusBox.style.display = 'none';
                btnRow.innerHTML = '<span style="color:#11111b; font-weight:900;">✓ DONE (System Response)</span>';
                btnRow.style.background = 'var(--accent-green)';

                outputBox.innerHTML = '<div id="plotly-canvas-1" style="width:100%; height:100%; border-radius:8px; overflow:hidden; animation: fadein 0.5s ease-in-out;"></div>';

                drawPlot1(csvData);

                isExecuted1 = true;
            }, 800);

        } catch (err) {
            statusText.style.color = 'var(--accent-red)';
            statusText.textContent = 'Error: ' + err.message;
        }
    }

    function drawPlot1(csvText) {
        const lines = csvText.trim().split('\n');
        const t = [], setpoint = [], ppo = [], zn = [], lower = [], upper = [];

        for (let i = 1; i < lines.length; i += 10) {
            const cols = lines[i].split(',');
            if (cols.length < 8) continue;

            const timeVal = parseFloat(cols[0]);
            const spVal = parseFloat(cols[1]);

            t.push(timeVal);
            setpoint.push(spVal);
            ppo.push(parseFloat(cols[2]));
            zn.push(parseFloat(cols[7]));
            lower.push(spVal * 0.95);
            upper.push(spVal * 1.05);
        }

        const traces = [
            { x: t, y: zn, name: 'ZN Output', line: { color: 'rgba(255,0,0,0.5)', width: 1.5 }, type: 'scatter' },
            { x: t, y: ppo, name: 'PPO Output', line: { color: 'rgba(0,0,255,0.9)', width: 2.5 }, type: 'scatter' },
            { x: t, y: setpoint, name: 'Setpoint', line: { color: 'rgba(0,128,0,1)', width: 2, dash: 'dash' }, type: 'scatter' },
            { x: t, y: lower, line: { width: 0, color: 'rgba(0,0,0,0)' }, showlegend: false, hoverinfo: 'skip', type: 'scatter' },
            { x: t, y: upper, fill: 'tonexty', fillcolor: 'rgba(255,255,255,0.7)', line: { width: 0, color: 'rgba(0,0,0,0)' }, name: 'Settling Band ±5%', type: 'scatter' }
        ];

        const layout = {
            paper_bgcolor: '#11111b', plot_bgcolor: '#11111b',
            font: { family: 'Inter, sans-serif', color: '#cdd6f4' },
            xaxis: { title: 'Time', gridcolor: 'rgba(255,255,255,0.15)', zerolinecolor: 'rgba(255,255,255,0.2)' },
            yaxis: { title: 'Output', gridcolor: 'rgba(255,255,255,0.15)', zerolinecolor: 'rgba(255,255,255,0.2)' },
            legend: { bgcolor: 'rgba(0,0,0,0.5)', font: { size: 12 }, orientation: 'h', y: 1.1 },
            margin: { l: 50, r: 20, t: 40, b: 50 }, hovermode: 'x unified'
        };

        Plotly.newPlot('plotly-canvas-1', traces, layout, { displayModeBar: true, responsive: true, displaylogo: false });
    }

    // --- Execution 2: Control Signal (Controlsignal.py) ---
    async function runSimulation2() {
        if (isExecuted2) return;

        const btnRow = document.getElementById('btn-run-2');
        const statusBox = document.getElementById('execution-status-2');
        const statusText = statusBox.querySelector('.status-text');
        const outputBox = document.getElementById('execution-output-2');

        btnRow.style.opacity = '0.5';
        btnRow.style.cursor = 'not-allowed';

        statusBox.style.display = 'flex';
        statusText.style.color = '#cdd6f4';
        statusText.textContent = 'python Controlsignal.py...';

        outputBox.innerHTML = '';

        try {
            const csvData = await fetch('ppo_pid_best_model_seed123.csv').then(r => r.text());

            statusText.style.color = 'var(--accent-green)';
            statusText.textContent = 'Rendering interactive figure...';

            setTimeout(() => {
                statusBox.style.display = 'none';
                btnRow.innerHTML = '<span style="color:#11111b; font-weight:900;">✓ DONE (Control Signal)</span>';
                btnRow.style.background = 'var(--accent-green)';

                outputBox.innerHTML = '<div id="plotly-canvas-2" style="width:100%; height:100%; border-radius:8px; overflow:hidden; animation: fadein 0.5s ease-in-out;"></div>';

                drawPlot2(csvData);

                isExecuted2 = true;
            }, 800);

        } catch (err) {
            statusText.style.color = 'var(--accent-red)';
            statusText.textContent = 'Error: ' + err.message;
        }
    }

    function drawPlot2(csvText) {
        const lines = csvText.trim().split('\n');
        const t = [], ppo_u = [], zn_u = [];

        // Control signal headers: PPO_Control_Signal (3), ZN_PID_Control_Signal (8)
        for (let i = 1; i < lines.length; i += 10) {
            const cols = lines[i].split(',');
            if (cols.length < 9) continue;

            t.push(parseFloat(cols[0]));
            ppo_u.push(parseFloat(cols[3]));
            zn_u.push(parseFloat(cols[8]));
        }

        const traces = [
            { x: t, y: zn_u, name: 'ZN Control Signal', line: { color: 'rgba(255,0,0,0.5)', width: 1.5 }, type: 'scatter' },
            { x: t, y: ppo_u, name: 'PPO Control Signal', line: { color: 'rgba(0,0,255,0.5)', width: 2.5 }, type: 'scatter' }
        ];

        const layout = {
            paper_bgcolor: '#11111b', plot_bgcolor: '#11111b',
            font: { family: 'Inter, sans-serif', color: '#cdd6f4' },
            xaxis: { title: 'Time', gridcolor: 'rgba(255,255,255,0.15)', zerolinecolor: 'rgba(255,255,255,0.2)' },
            yaxis: { title: 'Control Signal', gridcolor: 'rgba(255,255,255,0.15)', zerolinecolor: 'rgba(255,255,255,0.2)' },
            legend: { bgcolor: 'rgba(0,0,0,0.5)', font: { size: 12 }, orientation: 'h', y: 1.1 },
            margin: { l: 50, r: 20, t: 40, b: 50 }, hovermode: 'x unified'
        };

        Plotly.newPlot('plotly-canvas-2', traces, layout, { displayModeBar: true, responsive: true, displaylogo: false });
    }

    document.addEventListener('DOMContentLoaded', init);
})();
