/* ============================================================
   HISTOGRAM.JS (Formerly Dashboard)
   Page 9 Histogram Viewer
   ============================================================ */

(function () {
  'use strict';

  let isExecuted = false;

  function init() {
    const btnRun = document.getElementById('btn-run-histogram');
    if (btnRun) {
      btnRun.addEventListener('click', runHistogram);
    }
  }

  async function runHistogram() {
    if (isExecuted) return;
    
    const btnRow = document.getElementById('btn-run-histogram');
    const statusBox = document.getElementById('histogram-status');
    const statusText = statusBox.querySelector('.status-text');
    const outputBox = document.getElementById('histogram-output');
    
    btnRow.style.opacity = '0.5';
    btnRow.style.cursor = 'not-allowed';
    
    statusBox.style.display = 'flex';
    statusText.style.color = '#cdd6f4';
    statusText.textContent = 'python histogram.py...';
    
    outputBox.innerHTML = '';
    
    try {
        setTimeout(() => {
            statusText.style.color = 'var(--accent-green)';
            statusText.textContent = 'Rendering histogram charts...';
        }, 600);
        
        setTimeout(() => {
            statusBox.style.display = 'none';
            btnRow.innerHTML = '<span style="color:#11111b; font-weight:900;">✓ DONE</span>';
            btnRow.style.background = 'var(--accent-green)';
            
            // Tampilkan pesan sukses statis agar saat di-back tidak terlihat loading stuck
            outputBox.innerHTML = `
                <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; animation: fadein 0.5s ease-in-out;">
                    <div style="color:var(--accent-green); font-size:48px; margin-bottom:16px;">✨</div>
                    <div style="color:var(--text-primary); font-size:18px; font-weight:bold;">Proses Pembuatan Selesai!</div>
                    <div style="color:var(--text-muted); font-size:14px; margin-top:8px;">Silakan geser ke grafik selanjutnya</div>
                </div>
            `;
            
            const images = [
              'Analisis_Final_State1_40.png',
              'Analisis_Final_State2_80.png',
              'Analisis_Final_State3_60.png',
              'Analisis_Final_State4_90.png',
              'Analisis_Final_State5_30.png'
            ];
            
            const track = document.getElementById('histogram-track');
            
            // Injeksi 5 halaman terpisah yang akan dibaca otomatis oleh navigasi 'app.js'
            images.forEach((img, idx) => {
                const isActive = (idx === 0) ? ' active' : ''; // Gambar pertama langsung mengambil alih state aktif
                const sectionHtml = `
                <div class="section-page${isActive}" style="height:100%; padding:0; align-items:stretch; justify-content:stretch;">
                  <div class="execution-slide graph-viewer" style="display:flex; flex-direction:column; height:100%; width:100%; padding:32px 32px 48px; background:var(--bg-base);">
                      <div class="graph-viewer__inner" style="flex:1; background:#1a1d29; border:1px solid #2d3040; border-radius:12px; padding:12px; display:flex; align-items:center; justify-content:center; box-shadow:0 8px 32px rgba(0,0,0,0.3);">
                          <img src="${img}" style="width:100%; height:100%; object-fit:contain; border-radius:8px;" alt="${img}">
                      </div>
                  </div>
                </div>`;
                track.insertAdjacentHTML('beforeend', sectionHtml);
            });
            
            // Hapus halaman runner (Section 0) permanen dari DOM agar saat menekan Back tidak muncul lagi
            const runnerPage = track.querySelector('div[data-section="0"]');
            if (runnerPage) runnerPage.remove();
            
            isExecuted = true;
        }, 1500);
    } catch(err) {
        statusText.style.color = 'var(--accent-red)';
        statusText.textContent = 'Error: ' + err.message;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
