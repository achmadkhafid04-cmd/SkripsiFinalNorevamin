codeviewer_content = r"""/* ============================================================
   CODEVIEWER.JS — Page 7 Code Viewer with Syntax Highlighting
   ============================================================ */

(function () {
  'use strict';

  const codeFiles = window.notebookData || {};
  let currentFile = 'skripsi2.ipynb';

  // CSS classes for syntax highlighting
  const SYN = {
    keyword: 'syn-kw',
    builtin: 'syn-bi',
    string: 'syn-str',
    number: 'syn-num',
    comment: 'syn-cmt',
    func: 'syn-fn',
    cls: 'syn-cls',
    decorator: 'syn-dec',
    self: 'syn-self'
  };

  // Inject syntax highlighting CSS
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    .syn-kw { color: #cba6f7; }
    .syn-bi { color: #94e2d5; }
    .syn-str { color: #a6e3a1; }
    .syn-num { color: #fab387; }
    .syn-cmt { color: #6c7086; font-style: italic; }
    .syn-fn { color: #89b4fa; }
    .syn-cls { color: #f9e2af; }
    .syn-dec { color: #f9e2af; }
    .syn-self { color: #f38ba8; }
  `;
  document.head.appendChild(styleEl);

  function init() {
    const tabsContainer = document.getElementById('codeviewer-tabs');
    const bodyContainer = document.getElementById('codeviewer-body');
    if (!tabsContainer || !bodyContainer) return;

    // Build file tabs
    Object.keys(codeFiles).forEach(filename => {
      const tab = document.createElement('div');
      tab.className = 'codeviewer-tab';
      tab.dataset.file = filename;
      tab.innerHTML = `<span class="file-icon">📓</span>${filename}`;
      tab.addEventListener('click', () => switchFile(filename));
      tabsContainer.appendChild(tab);
    });

    renderCode(currentFile);
  }

  function switchFile(filename) {
    currentFile = filename;
    renderCode(filename);
    document.querySelectorAll('.codeviewer-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.file === filename);
    });
  }

  function renderCode(filename) {
    const bodyContainer = document.getElementById('codeviewer-body');
    const file = codeFiles[filename];
    if (!file) return;

    let html = '';

    if (file.cells) {
      // Jupyter Notebook structure
      file.cells.forEach((cell, idx) => {
        if (cell.type === 'markdown') {
          html += `<div class="notebook-cell markdown-cell" style="padding: 16px 20px; margin: 12px 0; color: #a6adc8; font-family: 'Inter', sans-serif; font-size: 15px; line-height: 1.6; border-left: 4px solid var(--accent-blue); background: rgba(30,30,46,0.2); border-radius: 4px;">
            ${formatMarkdown(cell.source)}
          </div>`;
        } else if (cell.type === 'code') {
          html += `<div class="notebook-cell code-cell" style="display: flex; margin: 16px 0; background: rgba(17,17,27,0.7); border-radius: 8px; overflow: hidden; border: 1px solid var(--border-default);">`;
          
          let execStr = cell.execution_count !== 'null' ? cell.execution_count : ' ';
          html += `<div class="cell-prompt" style="padding: 16px 12px; width: 60px; min-width: 60px; text-align: right; font-family: 'Fira Code', monospace; font-size: 13px; color: #89b4fa; background: rgba(30,30,46,0.6); border-right: 1px solid var(--border-default);">[${execStr}]:</div>`;
          
          html += `<div class="cell-content" style="flex: 1; padding: 16px; overflow-x: auto;">`;
          html += `<pre style="margin: 0;"><code>`;
          
          const codeLines = cell.source.split('\n');
          let lineNum = 1;
          codeLines.forEach(line => {
            html += `<div class="code-line" style="min-height: 20px;"><span class="code-line-number" style="display:inline-block; width:30px; color:#45475a; user-select:none; font-family: 'Fira Code', monospace; font-size: 12px;">${lineNum}</span><span class="code-line-content" style="font-family: 'Fira Code', monospace; font-size: 13px;">${highlightPython(line)}</span></div>`;
            lineNum++;
          });
          
          html += `</code></pre></div></div>`;
        }
      });
    }

    bodyContainer.innerHTML = html;
  }

  function formatMarkdown(md) {
    let out = escapeHtml(md);
    
    // Bold
    out = out.replace(/\*\*(.*?)\*\*/g, '<strong style="color:#cdd6f4">$1</strong>');
    // Italics
    out = out.replace(/\*(.*?)\*/g, '<em>$1</em>');
    // Monospace code
    out = out.replace(/`(.*?)`/g, '<code style="background:rgba(255,255,255,0.1); padding:2px 4px; border-radius:4px; font-family:\'Fira Code\', monospace; font-size:13px;">$1</code>');
    
    // Headers (require multiline parsing)
    out = out.replace(/^### (.*)$/gm, '<h3 style="color:#89dceb; margin:16px 0 8px; font-size:18px;">$1</h3>');
    out = out.replace(/^## (.*)$/gm, '<h2 style="color:#cba6f7; margin:20px 0 10px; font-size:22px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 4px;">$1</h2>');
    out = out.replace(/^# (.*)$/gm, '<h1 style="color:#89b4fa; margin:24px 0 12px; font-size:26px;">$1</h1>');
    
    // Lists
    out = out.replace(/^- (.*)$/gm, '<div style="margin-left: 20px; display: list-item; list-style-type: disc;">$1</div>');
    
    // Quotes
    out = out.replace(/^&gt; (.*)$/gm, '<blockquote style="border-left: 3px solid #f9e2af; padding-left: 10px; margin: 10px 0; color: #f9e2af; font-style: italic;">$1</blockquote>');
    
    out = out.replace(/\n(?!(<div|<h|<b|<s))/g, '<br>');
    return out;
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function highlightPython(line) {
    let escaped = escapeHtml(line);
    const commentIdx = findCommentIndex(line);
    let code = escaped;
    let commentPart = '';
    if (commentIdx >= 0) {
      const escapedComment = escapeHtml(line.substring(commentIdx));
      code = escapeHtml(line.substring(0, commentIdx));
      commentPart = `<span class="${SYN.comment}">${escapedComment}</span>`;
    }

    code = code.replace(/(&quot;&quot;&quot;)(.*?)(&quot;&quot;&quot;)/g, `<span class="${SYN.string}">$1$2$3</span>`);
    code = code.replace(/(&quot;)((?:[^&]|&(?!quot;))*)(&quot;)/g, `<span class="${SYN.string}">$1$2$3</span>`);
    code = code.replace(/(&#39;|')((?:[^'\\]|\\.)*)(\1)/g, `<span class="${SYN.string}">$1$2$3</span>`);

    const keywords = ['class', 'def', 'return', 'if', 'else', 'elif', 'for', 'in', 'import', 'from', 'as', 'super', 'True', 'False', 'None', 'not', 'and', 'or', 'with', 'lambda', 'try', 'except', 'raise', 'pass', 'break', 'continue', 'while', 'yield', 'assert'];
    keywords.forEach(kw => {
      code = code.replace(new RegExp(`\\b(${kw})\\b`, 'g'), (match, p1, offset) => {
        const before = code.substring(Math.max(0, offset - 30), offset);
        if (before.includes('class="')) return match;
        return `<span class="${SYN.keyword}">${p1}</span>`;
      });
    });

    code = code.replace(/\b(self)\b/g, `<span class="${SYN.self}">$1</span>`);

    const builtins = ['print', 'range', 'len', 'int', 'float', 'str', 'abs', 'max', 'min', 'sum', 'np', 'enumerate', 'zip', 'list', 'dict', 'tuple', 'set', 'type', 'isinstance', 'hasattr', 'getattr', 'signal', 'spaces', 'gym', 'PPO', 'pd'];
    builtins.forEach(fn => {
      code = code.replace(new RegExp(`\\b(${fn})\\b(?![\\w-])`, 'g'), `<span class="${SYN.builtin}">$1</span>`);
    });

    code = code.replace(/\b(\d+\.?\d*([eE][+-]?\d+)?j?)\b/g, `<span class="${SYN.number}">$1</span>`);
    code = code.replace(new RegExp(`(<span class="${SYN.keyword}">def</span>\\s+)(\\w+)`, 'g'), `$1<span class="${SYN.func}">$2</span>`);
    code = code.replace(new RegExp(`(<span class="${SYN.keyword}">class</span>\\s+)(\\w+)`, 'g'), `$1<span class="${SYN.cls}">$2</span>`);

    return code + commentPart;
  }

  function findCommentIndex(str) {
    let inString = false;
    let stringChar = '';
    for (let i = 0; i < str.length; i++) {
      if (!inString && (str[i] === '"' || str[i] === "'")) {
        inString = true;
        stringChar = str[i];
      } else if (inString && str[i] === stringChar && str[i-1] !== '\\') {
        inString = false;
      } else if (!inString && str[i] === '#') {
        return i;
      }
    }
    return -1;
  }

  document.addEventListener('DOMContentLoaded', init);
})();
"""

with open(r"c:\Users\DELL\Documents\SKRIPSI\Vibeskripsi\Presentation\js\codeviewer.js", "w", encoding="utf-8") as f:
    f.write(codeviewer_content)
