/* ============================================================
   FLOWCHART.JS — Page 6 Interactive Flowchart + Modals
   ============================================================ */

(function () {
  'use strict';

  const modalData = {
    'studi-literatur': {
      title: 'Tahap Studi Literatur',
      content: `
        <p style="text-align: justify;">Tahap awal penelitian ini difokuskan pada kajian teoritis melalui studi literatur yang mencakup analisis dinamika dan pemodelan Electro Hydraulic Actuator (EHA), pemahaman prinsip kerja algoritma Proximal Policy Optimization (PPO) dalam reinforcement learning.</p>
      `
    },
    'desain-sistem': {
      title: 'Tahap Desain Sistem',
      content: `
        <p style="text-align: justify;">Perancangan ini mencakup penentuan arsitektur agen, hyperparameter, serta formulasi fungsi objektif (reward function) yang dirancang secara spesifik untuk meminimalkan tracking error keseluruhan sekaligus mencegah terjadinya underfitting, overfitting, maupun respon sistem yang lambat (sluggish).</p>
      `
    },
    'optimasi-pid': {
      title: 'Tahap Optimasi Parameter PID',
      content: `
        <p style="text-align: justify;">Berfokus pada pembangunan ekosistem perangkat lunak yang memungkinkan agen Reinforcement Learning untuk berinteraksi dengan model plant dengan kerangka kerja standar Gymnasium.</p>
      `
    },
    'analisis-komparatif': {
      title: 'Proses Komparatif PPO dengan PID Konvensional',
      content: `
        <p style="text-align: justify;">Menetapkan standar kinerja dasar (baseline performance) menggunakan metode penalaan konvensional yang telah mapan. Langkah ini krusial untuk memvalidasi apakah metode PPO yang diusulkan benar benar memberikan peningkatan kinerja yang signifikan atau tidak.</p>
      `
    }
  };

  let overlay, modalTitle, modalBody, modalClose;
  
  const sequence = [
    'studi-literatur',
    'desain-sistem',
    'optimasi-pid',
    'analisis-komparatif'
  ];
  let currentSeqIndex = -1;

  function openModalById(id) {
    const data = modalData[id];
    if (data && overlay && modalTitle && modalBody) {
      modalTitle.textContent = data.title;
      modalBody.innerHTML = data.content;
      overlay.classList.add('active');
    }
  }

  function closeModal() {
    if (overlay) overlay.classList.remove('active');
  }

  window.FlowchartAPI = {
    next: function () {
      // Hanya ganti modal jika pop-up sedang aktif (sudah diklik manual)
      if (currentSeqIndex === -1) return false;

      if (currentSeqIndex < sequence.length - 1) {
        currentSeqIndex++;
        openModalById(sequence[currentSeqIndex]);
        return true;
      } else if (currentSeqIndex === sequence.length - 1) {
        currentSeqIndex = -1;
        closeModal();
        return true; // stay on slide to view the final chart state
      }
      return false;
    },
    prev: function () {
      // Jangan cegat tombol mundur jika pop-up tidak aktif
      if (currentSeqIndex === -1) return false;

      if (currentSeqIndex > 0) {
        currentSeqIndex--;
        openModalById(sequence[currentSeqIndex]);
        return true;
      } else if (currentSeqIndex === 0) {
        currentSeqIndex = -1;
        closeModal();
        return true; 
      }
      return false;
    },
    reset: function () {
      currentSeqIndex = -1;
      closeModal();
    }
  };

  function init() {
    overlay = document.getElementById('modal-overlay');
    modalTitle = document.getElementById('modal-title');
    modalBody = document.getElementById('modal-body');
    modalClose = document.getElementById('modal-close');

    if (!overlay) return;

    // Manual click override integration
    document.querySelectorAll('.flowchart-node').forEach(node => {
      node.addEventListener('click', () => {
        const id = node.dataset.modal;
        currentSeqIndex = sequence.indexOf(id);
        openModalById(id);
      });
    });

    modalClose.addEventListener('click', () => {
      window.FlowchartAPI.reset();
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        window.FlowchartAPI.reset();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay.classList.contains('active')) {
        window.FlowchartAPI.reset();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
